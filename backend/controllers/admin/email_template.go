package admin

import (
	"net/http"
	"strconv"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type EmailTemplateController struct {
	db            *gorm.DB
	outboxService *services.EmailOutboxService
	auditService  *services.AuditService
}

func NewEmailTemplateController(db *gorm.DB, outbox *services.EmailOutboxService, auditSvc *services.AuditService) *EmailTemplateController {
	return &EmailTemplateController{db: db, outboxService: outbox, auditService: auditSvc}
}

func (ctrl *EmailTemplateController) Index(c *gin.Context) {
	var items []models.EmailTemplate
	ctrl.db.Order("id ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Get templates success", items)
}

func (ctrl *EmailTemplateController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var tmpl models.EmailTemplate
	if err := ctrl.db.First(&tmpl, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Template not found")
		return
	}
	var req structs.UpdateEmailTemplateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if req.Name != nil {
		tmpl.Name = helpers.StripCRLF(*req.Name)
	}
	if req.Subject != nil {
		tmpl.Subject = helpers.StripCRLF(*req.Subject)
	}
	if req.BodyHTML != nil {
		tmpl.BodyHTML = *req.BodyHTML
	}
	if req.BodyText != nil {
		tmpl.BodyText = *req.BodyText
	}
	if req.IsActive != nil {
		tmpl.IsActive = *req.IsActive
	}
	if err := ctrl.db.Save(&tmpl).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update template")
		return
	}
	ctrl.auditService.LogContext(c, "email_templates", "update", "email_template", &tmpl.ID, "Updated template "+tmpl.Key, nil)
	helpers.RespondSuccess(c, http.StatusOK, "Template updated", tmpl)
}

func (ctrl *EmailTemplateController) TestSend(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var tmpl models.EmailTemplate
	if err := ctrl.db.First(&tmpl, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Template not found")
		return
	}
	var req structs.TestSendEmailTemplateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	vars := map[string]string{
		"name":             "Test User",
		"email":            req.ToEmail,
		"initial_password": "SAMPLE-ONLY-NOT-REAL",
		"ticket_code":      "PRZ-2026-TEST1234",
		"topic":            "research",
		"subject":          "Sample Inquiry Subject",
		"message":          "This is a sample message preview.",
		"entity_type":      "research",
		"author_name":      "Sample Author",
		"title":            "Sample Publication",
		"review_note":      "Please clarify benchmark table units.",
		"timestamp":        "2026-12-25 04:00 WIB",
		"ip":               "127.0.0.1",
	}
	subj, bodyHTML, bodyText := services.InterpolateTemplate(tmpl.Subject, tmpl.BodyHTML, tmpl.BodyText, vars)
	key := tmpl.Key
	if _, err := ctrl.outboxService.Enqueue(&key, req.ToEmail, nil, "[TEST] "+subj, bodyHTML, bodyText, nil, nil, nil); err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to queue test email")
		return
	}
	ctrl.auditService.LogContext(c, "email_templates", "test_send", "email_template", &tmpl.ID, "Queued test email for "+tmpl.Key, nil)
	helpers.RespondSuccess(c, http.StatusOK, "Test email queued in outbox", nil)
}
