package public

import (
	"net/http"
	"strings"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type RobotsController struct {
	db *gorm.DB
}

func NewRobotsController(db *gorm.DB) *RobotsController {
	return &RobotsController{db: db}
}

func (ctrl *RobotsController) Index(c *gin.Context) {
	var rows []models.SiteSetting
	ctrl.db.Where("is_public = ?", true).Find(&rows)
	settings := map[string]string{}
	for _, r := range rows {
		settings[r.Key] = helpers.CleanJSONString(r.Value)
	}

	baseURL := strings.TrimRight(settings["site_url"], "/")
	if baseURL == "" && config.AppConfig != nil {
		baseURL = strings.TrimRight(config.AppConfig.FrontendURL, "/")
	}
	if baseURL == "" {
		baseURL = "https://paytrizz.com"
	}

	var b strings.Builder
	b.WriteString("User-agent: *\nAllow: /\n")
	// Strictly trailing-slash / private routes so no prefix collision with public paths!
	for _, d := range []string{"/admin/", "/portal/", "/webmail/", "/api/", "/login", "/forgot-password", "/reset-password", "/change-password"} {
		b.WriteString("Disallow: " + d + "\n")
	}
	if !isSettingTrue(settings, "robots_index_models") {
		b.WriteString("Disallow: /models/\n")
	}
	if !isSettingTrue(settings, "robots_index_work") {
		b.WriteString("Disallow: /work/\n")
	}
	if !isSettingTrue(settings, "robots_index_research") {
		b.WriteString("Disallow: /research/\n")
	}
	if !isSettingTrue(settings, "robots_index_newsroom") {
		b.WriteString("Disallow: /newsroom/\n")
	}
	if !isSettingTrue(settings, "robots_index_team") {
		b.WriteString("Disallow: /team/\n")
	}

	if !isSettingTrue(settings, "robots_allow_ai_crawler") {
		aiBots := []string{"GPTBot", "ChatGPT-User", "CCBot", "ClaudeBot", "Google-Extended", "anthropic-ai", "Bytespider", "Amazonbot", "Meta-ExternalAgent"}
		for _, bot := range aiBots {
			b.WriteString("\nUser-agent: " + bot + "\nDisallow: /\n")
		}
	}

	b.WriteString("\nSitemap: " + baseURL + "/sitemap.xml\n")
	c.Data(http.StatusOK, "text/plain; charset=utf-8", []byte(b.String()))
}
