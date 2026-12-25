package mail

import (
	"crypto/sha256"
	"fmt"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const MaxMailAttachmentBytes = 10 << 20

var allowedMailExtensions = map[string]bool{
	".pdf": true, ".txt": true, ".csv": true, ".json": true, ".md": true,
	".doc": true, ".docx": true, ".xls": true, ".xlsx": true, ".ppt": true, ".pptx": true,
	".png": true, ".jpg": true, ".jpeg": true, ".webp": true, ".gif": true, ".zip": true,
}

type AttachmentController struct {
	db             *gorm.DB
	mailboxService *services.MailboxService
}

func NewAttachmentController(db *gorm.DB, mailboxSvc *services.MailboxService) *AttachmentController {
	return &AttachmentController{db: db, mailboxService: mailboxSvc}
}

func (ctrl *AttachmentController) dir() string {
	if config.AppConfig != nil && config.AppConfig.PrivateStoragePath != "" {
		return filepath.Join(config.AppConfig.PrivateStoragePath, "mail", "attachments")
	}
	return "./storage/private/mail/attachments"
}

func (ctrl *AttachmentController) Upload(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	fh, err := c.FormFile("file")
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "No file uploaded")
		return
	}
	ext := strings.ToLower(filepath.Ext(fh.Filename))
	if !allowedMailExtensions[ext] {
		helpers.RespondError(c, http.StatusBadRequest, "Attachment file type not allowed")
		return
	}

	src, err := fh.Open()
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Failed to open uploaded file")
		return
	}
	data, err := io.ReadAll(io.LimitReader(src, MaxMailAttachmentBytes+1))
	_ = src.Close()
	if err != nil || len(data) == 0 {
		helpers.RespondError(c, http.StatusBadRequest, "Empty or unreadable attachment")
		return
	}
	if len(data) > MaxMailAttachmentBytes {
		helpers.RespondError(c, http.StatusBadRequest, "Attachment exceeds 10 MB limit")
		return
	}

	dir := ctrl.dir()
	if err := os.MkdirAll(dir, 0700); err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Storage error")
		return
	}
	tok, err := helpers.GenerateURLSafeToken(20)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate filename")
		return
	}
	storedName := tok + ext
	dest := filepath.Join(dir, storedName)
	if err := os.WriteFile(dest, data, 0600); err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to save attachment")
		return
	}

	detectedMime := strings.Split(http.DetectContentType(data), ";")[0]
	sum := sha256.Sum256(data)
	att := models.MailAttachment{
		UploaderUserID: &uid,
		OriginalName:   helpers.StripCRLF(filepath.Base(fh.Filename)),
		StoredName:     storedName,
		Mime:           detectedMime,
		SizeBytes:      int64(len(data)),
		SHA256:         fmt.Sprintf("%x", sum),
	}
	if err := ctrl.db.Create(&att).Error; err != nil {
		_ = os.Remove(dest)
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to record attachment")
		return
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Attachment uploaded", att)
}

func (ctrl *AttachmentController) Download(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	ids, _ := ctrl.mailboxService.AccessibleMailboxIDs(uid, helpers.IsAdmin(c))
	attID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid attachment ID")
		return
	}
	var att models.MailAttachment
	if err := ctrl.db.First(&att, attID).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Attachment not found")
		return
	}

	// Strictly fail-closed ownership verification!
	if att.MessageID != nil {
		var msg models.MailMessage
		if err := ctrl.db.Where("id = ? AND mailbox_id IN ?", *att.MessageID, ids).First(&msg).Error; err != nil {
			helpers.RespondError(c, http.StatusForbidden, "Unauthorized")
			return
		}
	} else {
		if att.UploaderUserID == nil || *att.UploaderUserID != uid {
			helpers.RespondError(c, http.StatusForbidden, "Unauthorized")
			return
		}
	}

	absBase, _ := filepath.Abs(ctrl.dir())
	absFile, _ := filepath.Abs(filepath.Join(absBase, filepath.Base(att.StoredName)))
	if rel, err := filepath.Rel(absBase, absFile); err != nil || strings.HasPrefix(rel, "..") {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid path")
		return
	}
	if _, err := os.Stat(absFile); os.IsNotExist(err) {
		helpers.RespondError(c, http.StatusNotFound, "File missing on disk")
		return
	}

	c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": att.OriginalName}))
	c.Header("Content-Type", "application/octet-stream")
	c.File(absFile)
}

func (ctrl *AttachmentController) Destroy(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	attID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid attachment ID")
		return
	}
	var att models.MailAttachment
	if err := ctrl.db.First(&att, attID).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Attachment not found")
		return
	}

	// Strictly fail-closed: NEVER allow deleting nil-uploader inbound attachments!
	// Allow uploader OR any admin for shared company mailbox attachments.
	canDelete := att.UploaderUserID != nil && *att.UploaderUserID == uid
	if !canDelete && helpers.IsAdmin(c) && att.MailboxID != nil {
		var box models.Mailbox
		if err := ctrl.db.Select("owner_type").First(&box, *att.MailboxID).Error; err == nil && box.OwnerType == models.MailboxOwnerCompany {
			canDelete = true
		}
	}
	if !canDelete {
		helpers.RespondError(c, http.StatusForbidden, "Unauthorized to delete this attachment")
		return
	}
	msgID := att.MessageID
	if msgID != nil {
		var msg models.MailMessage
		if err := ctrl.db.First(&msg, *msgID).Error; err == nil && msg.State != models.MailStateDraft {
			helpers.RespondError(c, http.StatusBadRequest, "Cannot delete attachments from sent or received messages")
			return
		}
	}

	storedName := att.StoredName
	if err := ctrl.db.Delete(&att).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete attachment")
		return
	}
	if msgID != nil {
		var remaining int64
		ctrl.db.Model(&models.MailAttachment{}).Where("message_id = ?", *msgID).Count(&remaining)
		ctrl.db.Model(&models.MailMessage{}).Where("id = ?", *msgID).Update("has_attachments", remaining > 0)
	}
	var refs int64
	ctrl.db.Model(&models.MailAttachment{}).Where("stored_name = ?", storedName).Count(&refs)
	if refs == 0 {
		_ = os.Remove(filepath.Join(ctrl.dir(), filepath.Base(storedName)))
	}
	helpers.RespondSuccess(c, http.StatusOK, "Attachment deleted", nil)
}
