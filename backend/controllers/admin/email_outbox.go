package admin

import (
	"net/http"
	"strconv"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type EmailOutboxController struct {
	db           *gorm.DB
	auditService *services.AuditService
}

func NewEmailOutboxController(db *gorm.DB, auditSvc *services.AuditService) *EmailOutboxController {
	return &EmailOutboxController{db: db, auditService: auditSvc}
}

func (ctrl *EmailOutboxController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 25)
	q := ctrl.db.Model(&models.EmailOutbox{})
	if status := c.Query("status"); status != "" && status != "all" {
		q = q.Where("status = ?", status)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(to_email LIKE ? OR subject LIKE ? OR template_key LIKE ?)", term, term, term)
	}
	var total int64
	q.Count(&total)
	var items []models.EmailOutbox
	q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items)
	helpers.RespondPaginated(c, "Get email outbox success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *EmailOutboxController) Retry(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var entry models.EmailOutbox
	if err := ctrl.db.First(&entry, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Outbox entry not found")
		return
	}
	// Only failed emails or stuck sending emails (>5m old) may be retried (never resend already sent emails!)
	isStuckSending := entry.Status == "sending" && entry.UpdatedAt.Before(time.Now().Add(-5*time.Minute))
	if entry.Status != "failed" && !isStuckSending {
		helpers.RespondError(c, http.StatusBadRequest, "Only failed or stuck sending (>5m) emails can be retried")
		return
	}
	ctrl.db.Model(&entry).Updates(map[string]interface{}{
		"status":          "pending",
		"attempts":        0,
		"next_attempt_at": time.Now(),
		"last_error":      nil,
	})
	ctrl.auditService.LogContext(c, "email_outbox", "retry", "email_outbox", &entry.ID, "Requeued failed email", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Email queued for retry", nil)
}
