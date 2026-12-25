package public

import (
	"net/http"
	"strings"
	"time"

	"paytrizz-research-backend/helpers"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type AnalyticsController struct {
	db *gorm.DB
}

func NewAnalyticsController(db *gorm.DB) *AnalyticsController {
	return &AnalyticsController{db: db}
}

var validViewEntityTypes = map[string]bool{
	"model":    true,
	"work":     true,
	"research": true,
	"newsroom": true,
	"team":     true,
}

func isBotUserAgent(ua string) bool {
	l := strings.ToLower(ua)
	if l == "" {
		return false
	}
	for _, kw := range []string{"bot", "crawler", "spider", "slurp", "lighthouse", "headless", "curl/", "wget/", "python-requests"} {
		if strings.Contains(l, kw) {
			return true
		}
	}
	return false
}

func (ctrl *AnalyticsController) TrackView(c *gin.Context) {
	if isBotUserAgent(c.GetHeader("User-Agent")) {
		helpers.RespondSuccess(c, http.StatusOK, "Ignored", nil)
		return
	}
	var req struct {
		EntityType string `json:"entity_type" binding:"required"`
		EntitySlug string `json:"entity_slug" binding:"required,max=190"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	et := strings.ToLower(strings.TrimSpace(req.EntityType))
	slug := strings.TrimSpace(req.EntitySlug)
	if !validViewEntityTypes[et] || slug == "" {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid analytics target")
		return
	}
	today := time.Now().Format("2006-01-02")
	_ = ctrl.db.Exec(
		"INSERT INTO page_views (entity_type, entity_slug, view_date, views) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE views = views + 1",
		et, slug, today,
	).Error
	helpers.RespondSuccess(c, http.StatusOK, "Recorded", nil)
}
