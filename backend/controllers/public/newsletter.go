package public

import (
	"errors"
	"net/http"
	"strings"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type NewsletterController struct {
	db               *gorm.DB
	turnstileService *services.TurnstileService
}

func NewNewsletterController(db *gorm.DB, turnstileService *services.TurnstileService) *NewsletterController {
	return &NewsletterController{db: db, turnstileService: turnstileService}
}

func (ctrl *NewsletterController) Subscribe(c *gin.Context) {
	var req structs.SubscribeNewsletterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if strings.TrimSpace(req.Website) != "" {
		helpers.RespondSuccess(c, http.StatusOK, "Subscribed to release updates", nil)
		return
	}

	if ctrl.turnstileService != nil {
		if ok, err := ctrl.turnstileService.VerifyToken(req.TurnstileToken, c.ClientIP()); !ok || err != nil {
			msg := "Please complete the verification challenge."
			if err != nil {
				msg = err.Error()
			}
			helpers.RespondError(c, http.StatusBadRequest, msg)
			return
		}
	}

	email := strings.ToLower(helpers.StripCRLF(req.Email))
	source := req.Source
	if source == "" {
		source = "footer"
	}

	var existing models.NewsletterSubscriber
	err := ctrl.db.Where("email = ?", email).First(&existing).Error
	if err == nil {
		if existing.Status == "bounced" || existing.Status == "complained" {
			helpers.RespondSuccess(c, http.StatusOK, "Subscription request recorded", nil)
			return
		}
		if existing.Status != "active" {
			ctrl.db.Model(&existing).Update("status", "active")
		}
		helpers.RespondSuccess(c, http.StatusOK, "You are subscribed to PayTrizz Research updates", nil)
		return
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to subscribe")
		return
	}

	tok, _ := helpers.GenerateURLSafeToken(24)
	sub := models.NewsletterSubscriber{
		Email:                email,
		Status:               "active",
		Source:               source,
		UnsubscribeTokenHash: helpers.SHA256Hex(tok),
	}
	if err := ctrl.db.Create(&sub).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to save subscription")
		return
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Subscribed to PayTrizz Research updates", nil)
}

func (ctrl *NewsletterController) Unsubscribe(c *gin.Context) {
	var req structs.UnsubscribeNewsletterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	hash := helpers.SHA256Hex(req.Token)
	res := ctrl.db.Model(&models.NewsletterSubscriber{}).
		Where("unsubscribe_token_hash = ?", hash).
		Update("status", "unsubscribed")
	if res.Error != nil || res.RowsAffected == 0 {
		helpers.RespondError(c, http.StatusNotFound, "Subscription not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Unsubscribed successfully", nil)
}
