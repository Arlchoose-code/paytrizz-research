package admin

import (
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

type MailMonitorController struct {
	db         *gorm.DB
	logService *services.MailLogService
}

func NewMailMonitorController(db *gorm.DB, logSvc *services.MailLogService) *MailMonitorController {
	return &MailMonitorController{db: db, logService: logSvc}
}

func (ctrl *MailMonitorController) Index(c *gin.Context) {
	var boxes []models.Mailbox
	ctrl.db.Preload("User").Where("owner_type = ?", models.MailboxOwnerMember).Order("id DESC").Find(&boxes)

	type item struct {
		ID           uint64 `json:"id"`
		Address      string `json:"address"`
		DisplayName  string `json:"display_name"`
		Status       string `json:"status"`
		OwnerName    string `json:"owner_name"`
		OwnerEmail   string `json:"owner_email"`
		MessageCount int64  `json:"message_count"`
		UnreadCount  int64  `json:"unread_count"`
	}
	out := make([]item, len(boxes))
	for i, b := range boxes {
		var total, unread int64
		ctrl.db.Model(&models.MailMessage{}).Where("mailbox_id = ?", b.ID).Count(&total)
		ctrl.db.Model(&models.MailMessage{}).Where("mailbox_id = ? AND folder = ? AND is_read = ?", b.ID, models.MailFolderInbox, false).Count(&unread)
		name, email := "", ""
		if b.User != nil {
			name, email = b.User.Name, b.User.Email
		}
		out[i] = item{ID: b.ID, Address: b.Address, DisplayName: b.DisplayName, Status: b.Status, OwnerName: name, OwnerEmail: email, MessageCount: total, UnreadCount: unread}
	}
	helpers.RespondSuccess(c, http.StatusOK, "Member mailboxes", out)
}

func (ctrl *MailMonitorController) ShowMailbox(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid mailbox ID")
		return
	}
	var box models.Mailbox
	if err := ctrl.db.Where("id = ? AND owner_type = ?", id, models.MailboxOwnerMember).First(&box).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Member mailbox not found")
		return
	}
	page, perPage, offset := helpers.ParsePagination(c, 25)

	// Record EXACTLY ONCE only on page 1 (or when log=1), preventing duplicate audit logs!
	if page == 1 && c.Query("silent") != "1" {
		actorID, _ := helpers.GetUserID(c)
		ctrl.logService.Record(&actorID, &box.ID, box.Address, "opened_mailbox", map[string]interface{}{"mode": "read_only_audit"}, c.ClientIP(), c.GetHeader("User-Agent"))
	}

	var total int64
	q := ctrl.db.Model(&models.MailMessage{}).Where("mailbox_id = ?", box.ID)
	if folder := strings.ToLower(strings.TrimSpace(c.Query("folder"))); folder != "" && folder != "all" {
		switch folder {
		case "inbox", "archive", "sent", "drafts", "spam", "trash":
			q = q.Where("folder = ?", folder)
		case "starred":
			q = q.Where("is_starred = ?", true)
		case "snoozed":
			q = q.Where("snoozed_until IS NOT NULL")
		case "scheduled":
			q = q.Where("state = ?", models.MailStateScheduled)
		}
	}
	if search := strings.TrimSpace(c.Query("search")); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(subject LIKE ? OR from_address LIKE ? OR from_name LIKE ? OR snippet LIKE ?)", term, term, term, term)
	}
	q.Count(&total)
	var msgs []models.MailMessage
	q.Preload("Attachments").Order("sort_at DESC, id DESC").Offset(offset).Limit(perPage).Find(&msgs)

	helpers.RespondSuccess(c, http.StatusOK, "Mailbox messages (read-only)", gin.H{
		"mailbox":  box,
		"messages": helpers.BuildPaginated(page, perPage, total, msgs),
	})
}

func (ctrl *MailMonitorController) ShowMessage(c *gin.Context) {
	msgID, err := strconv.ParseUint(c.Param("message_id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid message ID")
		return
	}
	var msg models.MailMessage
	if err := ctrl.db.Preload("Mailbox").Preload("Attachments").Preload("Labels").First(&msg, msgID).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Message not found")
		return
	}
	if msg.Mailbox == nil || msg.Mailbox.OwnerType != models.MailboxOwnerMember {
		helpers.RespondError(c, http.StatusForbidden, "Only member mailboxes are monitored here")
		return
	}
	if msg.BodyHTML != nil {
		san := helpers.SanitizeHTML(*msg.BodyHTML)
		msg.BodyHTML = &san
	}

	actorID, _ := helpers.GetUserID(c)
	ctrl.logService.Record(&actorID, &msg.MailboxID, msg.Mailbox.Address, "viewed_message", map[string]interface{}{"message_id": msg.ID, "subject": msg.Subject}, c.ClientIP(), c.GetHeader("User-Agent"))

	helpers.RespondSuccess(c, http.StatusOK, "Message detail (read-only)", msg)
}

func (ctrl *MailMonitorController) DownloadAttachment(c *gin.Context) {
	attID, err := strconv.ParseUint(c.Param("attachment_id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid attachment ID")
		return
	}
	var att models.MailAttachment
	if err := ctrl.db.First(&att, attID).Error; err != nil || att.MailboxID == nil {
		helpers.RespondError(c, http.StatusNotFound, "Attachment not found")
		return
	}
	var box models.Mailbox
	if err := ctrl.db.First(&box, *att.MailboxID).Error; err != nil || box.OwnerType != models.MailboxOwnerMember {
		helpers.RespondError(c, http.StatusForbidden, "Unauthorized")
		return
	}
	base := "./storage/private/mail/attachments"
	if config.AppConfig != nil && config.AppConfig.PrivateStoragePath != "" {
		base = filepath.Join(config.AppConfig.PrivateStoragePath, "mail", "attachments")
	}
	absBase, _ := filepath.Abs(base)
	absFile, _ := filepath.Abs(filepath.Join(absBase, filepath.Base(att.StoredName)))
	if rel, err := filepath.Rel(absBase, absFile); err != nil || strings.HasPrefix(rel, "..") {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid attachment path")
		return
	}
	if _, err := os.Stat(absFile); os.IsNotExist(err) {
		helpers.RespondError(c, http.StatusNotFound, "File missing on disk")
		return
	}
	actorID, _ := helpers.GetUserID(c)
	ctrl.logService.Record(&actorID, &box.ID, box.Address, "downloaded_attachment", map[string]interface{}{"attachment_id": att.ID, "filename": att.OriginalName}, c.ClientIP(), c.GetHeader("User-Agent"))

	c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": att.OriginalName}))
	c.Header("Content-Type", "application/octet-stream")
	c.File(absFile)
}
