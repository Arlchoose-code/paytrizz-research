package public

import (
	"fmt"
	"net/http"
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
	db               *gorm.DB
	turnstileService *services.TurnstileService
	outboxService    *services.EmailOutboxService
}

func NewInquiryController(db *gorm.DB, turnstileService *services.TurnstileService, outboxService *services.EmailOutboxService) *InquiryController {
	return &InquiryController{db: db, turnstileService: turnstileService, outboxService: outboxService}
}

// Store handles public inquiry submissions with honeypot + DB-toggled Turnstile + decoupled optional notifications.
func (ctrl *InquiryController) Store(c *gin.Context) {
	var req structs.CreateInquiryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	// Honeypot check (bots fill hidden field)
	if strings.TrimSpace(req.Website) != "" {
		helpers.RespondSuccess(c, http.StatusCreated, "Inquiry received successfully", gin.H{"ticket_code": "PRZ-RECEIVED"})
		return
	}

	if ok, err := ctrl.turnstileService.VerifyToken(req.TurnstileToken, c.ClientIP()); !ok || err != nil {
		msg := "Please complete the verification challenge."
		if err != nil {
			msg = err.Error()
		}
		helpers.RespondError(c, http.StatusBadRequest, msg)
		return
	}

	if req.SourceURL != "" && !helpers.ValidateSafeURL(req.SourceURL, true, false) {
		req.SourceURL = ""
	}

	topic := req.Topic
	if topic == "" {
		topic = "general"
	}
	if req.MemberID != nil {
		var tm models.TeamMember
		if err := ctrl.db.Where("id = ? AND is_published = ?", *req.MemberID, true).First(&tm).Error; err != nil {
			helpers.RespondError(c, http.StatusBadRequest, "Selected team member not found")
			return
		}
		topic = "member"
	}

	ticket, err := helpers.GenerateTicketCode("PRZ", time.Now().Year())
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate tracking ticket")
		return
	}

	inq := models.Inquiry{
		TicketCode: ticket,
		Topic:      topic,
		MemberID:   req.MemberID,
		Name:       helpers.StripCRLF(req.Name),
		Email:      strings.ToLower(helpers.StripCRLF(req.Email)),
		Company:    helpers.StripCRLF(req.Company),
		Phone:      helpers.StripCRLF(req.Phone),
		Subject:    helpers.StripCRLF(req.Subject),
		Message:    strings.TrimSpace(req.Message),
		Status:     "new",
		IP:         c.ClientIP(),
		UserAgent:  helpers.TruncateRunes(c.GetHeader("User-Agent"), 480),
		SourceURL:  req.SourceURL,
	}
	if err := ctrl.db.Create(&inq).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to save inquiry")
		return
	}
	services.NewNotificationService(ctrl.db).NotifyAdmins(
		"inquiry",
		"New inquiry: "+inq.TicketCode,
		inq.Name+" ("+inq.Topic+") - "+inq.Subject,
		"/admin/inquiries",
	)

	// Visitor confirmation (safe escaped HTML)
	_, _ = ctrl.outboxService.SendTemplated("inquiry_visitor_confirmation", inq.Email, &inq.Name, map[string]string{
		"name":        inq.Name,
		"ticket_code": inq.TicketCode,
		"subject":     inq.Subject,
		"message":     inq.Message,
	}, nil, ptrStr("inquiry"), &inq.ID)

	// Optional admin alert - NEVER defaults to admin@paytrizz.com company inbox!
	var notifySetting, targetSetting models.SiteSetting
	shouldNotify := false
	if err := ctrl.db.Where("`key` = ?", "notify_admin_on_inquiry").First(&notifySetting).Error; err == nil {
		val := strings.ToLower(helpers.CleanJSONString(notifySetting.Value))
		shouldNotify = val == "true" || val == "1"
	}
	if shouldNotify {
		if err := ctrl.db.Where("`key` = ?", "inquiry_notification_email").First(&targetSetting).Error; err == nil {
			alertEmail := strings.ToLower(strings.TrimSpace(helpers.CleanJSONString(targetSetting.Value)))
			if alertEmail != "" {
				base := "http://localhost:3000"
				if config.AppConfig != nil && config.AppConfig.FrontendURL != "" {
					base = strings.TrimRight(config.AppConfig.FrontendURL, "/")
				}
				adminURL := fmt.Sprintf("%s/admin/inquiries?id=%d", base, inq.ID)
				replyTo := inq.Email
				_, _ = ctrl.outboxService.SendTemplated("inquiry_admin_notification", alertEmail, ptrStr("PayTrizz Lab Alerts"), map[string]string{
					"ticket_code": inq.TicketCode,
					"topic":       inq.Topic,
					"name":        inq.Name,
					"email":       inq.Email,
					"subject":     inq.Subject,
					"message":     inq.Message,
					"admin_url":   adminURL,
				}, &replyTo, ptrStr("inquiry"), &inq.ID)
			}
		}
	}

	helpers.RespondSuccess(c, http.StatusCreated, "Inquiry received successfully", gin.H{
		"ticket_code": inq.TicketCode,
		"topic":       inq.Topic,
	})
}
