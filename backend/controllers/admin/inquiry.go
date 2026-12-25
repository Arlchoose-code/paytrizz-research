package admin

import (
	"fmt"
	"html"
	"net/http"
	"strconv"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type InquiryController struct {
	db           *gorm.DB
	sesClient    *services.SESClientService
	auditService *services.AuditService
}

func NewInquiryController(db *gorm.DB, sesClient *services.SESClientService, auditSvc *services.AuditService) *InquiryController {
	return &InquiryController{db: db, sesClient: sesClient, auditService: auditSvc}
}

func (ctrl *InquiryController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 20)
	q := ctrl.db.Model(&models.Inquiry{}).Preload("Member").Preload("Handler").Preload("Replies", func(tx *gorm.DB) *gorm.DB { return tx.Order("created_at ASC") })
	if status := c.Query("status"); status != "" && status != "all" {
		q = q.Where("status = ?", status)
	}
	if topic := c.Query("topic"); topic != "" && topic != "all" {
		q = q.Where("topic = ?", topic)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(ticket_code LIKE ? OR name LIKE ? OR email LIKE ? OR subject LIKE ? OR company LIKE ?)", term, term, term, term, term)
	}
	var total int64
	q.Count(&total)
	var items []models.Inquiry
	q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items)
	helpers.RespondPaginated(c, "Get inquiries success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *InquiryController) Show(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid inquiry ID")
		return
	}
	var item models.Inquiry
	if err := ctrl.db.Preload("Member").Preload("Handler").Preload("Replies.Sender").First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Inquiry not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get inquiry success", item)
}

func (ctrl *InquiryController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid inquiry ID")
		return
	}
	var req structs.UpdateInquiryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	actorID, _ := helpers.GetUserID(c)
	res := ctrl.db.Model(&models.Inquiry{}).Where("id = ?", id).Updates(map[string]interface{}{
		"status":        req.Status,
		"handled_by_id": actorID,
	})
	if res.Error != nil || res.RowsAffected == 0 {
		helpers.RespondError(c, http.StatusNotFound, "Inquiry not found")
		return
	}
	ctrl.auditService.LogContext(c, "inquiries", "update_status", "inquiry", &id, "Set status to "+req.Status, nil)
	helpers.RespondSuccess(c, http.StatusOK, "Inquiry status updated", nil)
}

// Reply sends a direct reply from Admin Inquiries (default hello@paytrizz.com) and logs history.
func (ctrl *InquiryController) Reply(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid inquiry ID")
		return
	}
	var inq models.Inquiry
	if err := ctrl.db.First(&inq, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Inquiry not found")
		return
	}
	var req structs.CreateInquiryReplyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	mailDomain := "paytrizz.com"
	if config.AppConfig != nil && config.AppConfig.MailDomain != "" {
		mailDomain = strings.ToLower(config.AppConfig.MailDomain)
	}
	fromAddr := "hello@" + mailDomain
	if config.AppConfig != nil && config.AppConfig.SystemReplyTo != "" {
		fromAddr = strings.ToLower(config.AppConfig.SystemReplyTo)
	}
	if req.FromAddress != "" {
		candidate := strings.ToLower(helpers.StripCRLF(req.FromAddress))
		if !strings.HasSuffix(candidate, "@"+mailDomain) || strings.Count(candidate, "@") != 1 {
			helpers.RespondError(c, http.StatusBadRequest, "From address must belong to @"+mailDomain)
			return
		}
		fromAddr = candidate
	}

	bodyText := strings.TrimSpace(req.BodyText)
	bodyHTML := req.BodyHTML
	if bodyHTML == "" {
		bodyHTML = "<p>" + strings.ReplaceAll(html.EscapeString(bodyText), "\n", "<br>") + "</p>"
	} else {
		bodyHTML = helpers.SanitizeHTML(bodyHTML)
	}
	subject := fmt.Sprintf("Re: [%s] %s", inq.TicketCode, helpers.StripCRLF(inq.Subject))
	if strings.TrimSpace(req.Subject) != "" {
		subject = helpers.StripCRLF(req.Subject)
	}

	sesID, sendErr := ctrl.sesClient.SendRawMessage(services.SESRawEmailOptions{
		From:     fromAddr,
		To:       []string{inq.Email},
		ReplyTo:  []string{fromAddr},
		Subject:  subject,
		BodyText: bodyText,
		BodyHTML: &bodyHTML,
	})

	actorID, _ := helpers.GetUserID(c)
	now := time.Now()
	status := "delivered"
	var sesPtr *string
	var sentPtr *time.Time
	if sendErr != nil {
		status = "failed"
	} else {
		sesPtr = &sesID
		sentPtr = &now
	}

	reply := models.InquiryReply{
		InquiryID:      inq.ID,
		SenderUserID:   &actorID,
		FromAddress:    fromAddr,
		BodyHTML:       bodyHTML,
		BodyText:       bodyText,
		SESMessageID:   sesPtr,
		DeliveryStatus: status,
		SentAt:         sentPtr,
	}
	if err := ctrl.db.Create(&reply).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to save reply record")
		return
	}
	if sendErr != nil {
		helpers.RespondError(c, http.StatusBadGateway, "Failed to send reply via email service")
		return
	}

	ctrl.db.Model(&inq).Updates(map[string]interface{}{"status": "replied", "handled_by_id": actorID})
	ctrl.auditService.LogContext(c, "inquiries", "reply", "inquiry", &inq.ID, "Replied to "+inq.Email, nil)
	helpers.RespondSuccess(c, http.StatusCreated, "Reply sent successfully", reply)
}

func (ctrl *InquiryController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid inquiry ID")
		return
	}
	if err := ctrl.db.Delete(&models.Inquiry{}, id).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete inquiry")
		return
	}
	ctrl.auditService.LogContext(c, "inquiries", "delete", "inquiry", &id, "Deleted inquiry", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Inquiry deleted", nil)
}
