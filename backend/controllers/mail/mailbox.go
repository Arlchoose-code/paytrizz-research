package mail

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type MailboxController struct {
	db             *gorm.DB
	mailboxService *services.MailboxService
}

func NewMailboxController(db *gorm.DB, mailboxSvc *services.MailboxService) *MailboxController {
	return &MailboxController{db: db, mailboxService: mailboxSvc}
}

func (ctrl *MailboxController) Index(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	boxes, err := ctrl.mailboxService.AccessibleMailboxes(uid, isAdmin)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load mailboxes")
		return
	}
	// Also include soft-deleted recoverable mailboxes (within retention)
	var deleted []models.Mailbox
	q := ctrl.db.Where("status = ?", models.MailboxStatusDeleted)
	if isAdmin {
		q = q.Where("owner_type = ?", models.MailboxOwnerCompany)
	} else {
		q = q.Where("owner_type = ? AND user_id = ?", models.MailboxOwnerMember, uid)
	}
	q.Order("deleted_at DESC").Find(&deleted)

	helpers.RespondSuccess(c, http.StatusOK, "Mailboxes", gin.H{
		"active":  boxes,
		"deleted": deleted,
	})
}

func (ctrl *MailboxController) Store(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	var req structs.CreateMailboxRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	ownerType := models.MailboxOwnerMember
	var ownerUserID *uint64 = &uid
	if isAdmin {
		ownerType = models.MailboxOwnerCompany
		ownerUserID = nil
	}
	box, err := ctrl.mailboxService.CreateMailbox(uid, ownerType, ownerUserID, req.LocalPart, req.DisplayName, req.Color, req.IsDefault, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Mailbox created successfully", box)
}

func (ctrl *MailboxController) Update(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid mailbox ID")
		return
	}
	var req structs.UpdateMailboxRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	box, err := ctrl.mailboxService.UpdateMailbox(uid, helpers.IsAdmin(c), id, req.DisplayName, req.SignatureHTML, req.Color, req.IsDefault)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	if req.AutoReplyEnabled != nil || req.AutoReplySubject != nil || req.AutoReplyBody != nil || req.AutoReplyStartAt != nil || req.AutoReplyEndAt != nil {
		parseT := func(raw *string) *time.Time {
			if raw == nil || strings.TrimSpace(*raw) == "" {
				return nil
			}
			for _, layout := range []string{time.RFC3339, "2006-01-02T15:04:05", "2006-01-02T15:04", "2006-01-02"} {
				if t, terr := time.ParseInLocation(layout, strings.TrimSpace(*raw), time.Local); terr == nil {
					return &t
				}
			}
			return nil
		}
		startAt := box.AutoReplyStartAt
		if req.AutoReplyStartAt != nil {
			startAt = parseT(req.AutoReplyStartAt)
		}
		endAt := box.AutoReplyEndAt
		if req.AutoReplyEndAt != nil {
			endAt = parseT(req.AutoReplyEndAt)
		}
		updated, uerr := ctrl.mailboxService.UpdateMailboxAutoReply(uid, helpers.IsAdmin(c), id, req.AutoReplyEnabled, req.AutoReplySubject, req.AutoReplyBody, startAt, endAt)
		if uerr != nil {
			helpers.RespondError(c, http.StatusBadRequest, uerr.Error())
			return
		}
		box = updated
	}
	helpers.RespondSuccess(c, http.StatusOK, "Mailbox updated", box)
}

func (ctrl *MailboxController) Destroy(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid mailbox ID")
		return
	}
	if err := ctrl.mailboxService.SoftDeleteMailbox(uid, helpers.IsAdmin(c), id, c.ClientIP(), c.GetHeader("User-Agent")); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Mailbox moved to quarantine (recoverable for retention period)", nil)
}

func (ctrl *MailboxController) Restore(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid mailbox ID")
		return
	}
	box, err := ctrl.mailboxService.RestoreMailbox(uid, helpers.IsAdmin(c), id, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Mailbox restored", box)
}
