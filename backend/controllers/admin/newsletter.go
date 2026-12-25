package admin

import (
	"bytes"
	"encoding/csv"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type NewsletterController struct {
	db            *gorm.DB
	outboxService *services.EmailOutboxService
}

func NewNewsletterController(db *gorm.DB, outboxSvc *services.EmailOutboxService) *NewsletterController {
	return &NewsletterController{db: db, outboxService: outboxSvc}
}

func (ctrl *NewsletterController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 25)
	q := ctrl.db.Model(&models.NewsletterSubscriber{})
	if status := c.Query("status"); status != "" && status != "all" {
		q = q.Where("status = ?", status)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("email LIKE ?", term)
	}
	var total int64
	q.Count(&total)
	var items []models.NewsletterSubscriber
	q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items)
	helpers.RespondPaginated(c, "Get subscribers success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *NewsletterController) ExportCSV(c *gin.Context) {
	var items []models.NewsletterSubscriber
	q := ctrl.db.Model(&models.NewsletterSubscriber{})
	if status := c.Query("status"); status != "" && status != "all" {
		q = q.Where("status = ?", status)
	}
	q.Order("id DESC").Limit(10000).Find(&items)

	var buf bytes.Buffer
	w := csv.NewWriter(&buf)
	_ = w.Write([]string{"id", "email", "status", "source", "created_at"})
	for _, it := range items {
		_ = w.Write([]string{
			strconv.FormatUint(it.ID, 10),
			helpers.NeutralizeCSVCell(it.Email),
			helpers.NeutralizeCSVCell(it.Status),
			helpers.NeutralizeCSVCell(it.Source),
			it.CreatedAt.Format("2006-01-02 15:04:05"),
		})
	}
	w.Flush()
	c.Header("Content-Disposition", `attachment; filename="newsletter_subscribers.csv"`)
	c.Data(http.StatusOK, "text/csv; charset=utf-8", buf.Bytes())
}

func (ctrl *NewsletterController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid subscriber ID")
		return
	}
	ctrl.db.Delete(&models.NewsletterSubscriber{}, id)
	helpers.RespondSuccess(c, http.StatusOK, "Subscriber removed", nil)
}

func (ctrl *NewsletterController) ListBroadcasts(c *gin.Context) {
	var items []models.NewsletterBroadcast
	ctrl.db.Preload("SentBy").Order("id DESC").Limit(50).Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Broadcast history", items)
}

func (ctrl *NewsletterController) enqueueBroadcast(b *models.NewsletterBroadcast) {
	var subs []models.NewsletterSubscriber
	ctrl.db.Where("status = ?", "active").Find(&subs)
	base := "http://localhost:3000"
	if config.AppConfig != nil && config.AppConfig.FrontendURL != "" {
		base = strings.TrimRight(config.AppConfig.FrontendURL, "/")
	}
	sentCount := 0
	tmplKey := "newsletter_broadcast"
	for _, sub := range subs {
		unsubURL := fmt.Sprintf("%s/newsletter/unsubscribe?email=%s", base, sub.Email)
		if rawTok, terr := helpers.GenerateURLSafeToken(24); terr == nil {
			ctrl.db.Model(&models.NewsletterSubscriber{}).Where("id = ?", sub.ID).
				Update("unsubscribe_token_hash", helpers.SHA256Hex(rawTok))
			unsubURL = fmt.Sprintf("%s/newsletter/unsubscribe?token=%s", base, rawTok)
		}
		htmlBody := fmt.Sprintf(
			`<div style="font-family:sans-serif;max-width:640px;margin:0 auto;padding:24px;border:1px solid #E5E2D9;border-radius:16px;background:#FFFFFF;"><div style="background:#1D2023;color:#FCCF00;padding:14px 20px;border-radius:10px;font-weight:700;">PayTrizz Research</div><div style="margin-top:20px;color:#1D2023;line-height:1.6;">%s</div><hr style="margin:24px 0;border:0;border-top:1px solid #E5E2D9;"><p style="font-size:12px;color:#5A6068;">You are receiving this dispatch from PayTrizz Research. <a href="%s" style="color:#1D2023;">Unsubscribe</a>.</p></div>`,
			b.BodyHTML, unsubURL,
		)
		textBody := fmt.Sprintf("%s\n\n---\nUnsubscribe: %s", b.BodyText, unsubURL)
		name := "PayTrizz Subscriber"
		if ctrl.db.Create(&models.EmailOutbox{
			TemplateKey:   &tmplKey,
			ToEmail:       sub.Email,
			ToName:        &name,
			Subject:       b.Subject,
			BodyHTML:      htmlBody,
			BodyText:      textBody,
			Status:        "pending",
			MaxAttempts:   5,
			NextAttemptAt: time.Now(),
			RelatedType:   strPtrAdmin("newsletter_broadcast"),
			RelatedID:     &b.ID,
		}).Error == nil {
			sentCount++
		}
	}
	now := time.Now()
	ctrl.db.Model(b).Updates(map[string]interface{}{
		"status":          "queued",
		"recipient_count": sentCount,
		"sent_at":         now,
	})
	b.Status = "queued"
	b.RecipientCount = sentCount
	b.SentAt = &now
}

func (ctrl *NewsletterController) CreateBroadcast(c *gin.Context) {
	var req struct {
		Subject  string `json:"subject" binding:"required,min=3,max=255"`
		BodyHTML string `json:"body_html" binding:"required"`
		BodyText string `json:"body_text"`
		SendNow  bool   `json:"send_now"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	actorID, _ := helpers.GetUserID(c)
	cleanSubj := helpers.StripCRLF(req.Subject)
	cleanHTML := helpers.SanitizeHTML(req.BodyHTML)
	cleanText := strings.TrimSpace(req.BodyText)
	if cleanText == "" {
		cleanText = helpers.HTMLToPlainText(cleanHTML)
	}

	b := models.NewsletterBroadcast{
		Subject:  cleanSubj,
		BodyHTML: cleanHTML,
		BodyText: cleanText,
		Status:   "draft",
		SentByID: &actorID,
	}
	if err := ctrl.db.Create(&b).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to save broadcast")
		return
	}

	if req.SendNow {
		ctrl.enqueueBroadcast(&b)
	}

	helpers.RespondSuccess(c, http.StatusCreated, "Broadcast saved", b)
}

func (ctrl *NewsletterController) SendBroadcast(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid broadcast ID")
		return
	}
	var b models.NewsletterBroadcast
	if err := ctrl.db.First(&b, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Broadcast not found")
		return
	}
	if b.Status != "draft" {
		helpers.RespondError(c, http.StatusBadRequest, "Only draft broadcasts can be queued to send")
		return
	}
	ctrl.enqueueBroadcast(&b)
	helpers.RespondSuccess(c, http.StatusOK, "Broadcast queued for delivery", b)
}

func (ctrl *NewsletterController) DestroyBroadcast(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid broadcast ID")
		return
	}
	var b models.NewsletterBroadcast
	if err := ctrl.db.First(&b, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Broadcast not found")
		return
	}
	if b.Status != "draft" {
		helpers.RespondError(c, http.StatusBadRequest, "Only draft broadcasts can be deleted")
		return
	}
	if err := ctrl.db.Delete(&b).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete broadcast")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Draft broadcast deleted", nil)
}

func strPtrAdmin(s string) *string { return &s }
