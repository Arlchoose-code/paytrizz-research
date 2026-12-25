package public

import (
	"encoding/xml"
	"net/http"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SitemapController struct {
	db *gorm.DB
}

func NewSitemapController(db *gorm.DB) *SitemapController {
	return &SitemapController{db: db}
}

type sitemapURLSet struct {
	XMLName xml.Name     `xml:"urlset"`
	Xmlns   string       `xml:"xmlns,attr"`
	URLs    []sitemapURL `xml:"url"`
}

type sitemapURL struct {
	Loc        string `xml:"loc"`
	LastMod    string `xml:"lastmod,omitempty"`
	ChangeFreq string `xml:"changefreq,omitempty"`
	Priority   string `xml:"priority,omitempty"`
}

func (ctrl *SitemapController) getSettingMap() map[string]string {
	var rows []models.SiteSetting
	ctrl.db.Where("is_public = ?", true).Find(&rows)
	m := map[string]string{}
	for _, r := range rows {
		m[r.Key] = helpers.CleanJSONString(r.Value)
	}
	return m
}

func isSettingTrue(m map[string]string, key string) bool {
	v, ok := m[key]
	if !ok {
		return true
	}
	v = strings.ToLower(strings.TrimSpace(v))
	return v != "false" && v != "0"
}

func (ctrl *SitemapController) Index(c *gin.Context) {
	settings := ctrl.getSettingMap()
	baseURL := strings.TrimRight(settings["site_url"], "/")
	if baseURL == "" && config.AppConfig != nil {
		baseURL = strings.TrimRight(config.AppConfig.FrontendURL, "/")
	}
	if baseURL == "" {
		baseURL = "https://paytrizz.com"
	}

	var urls []sitemapURL
	pagePaths := map[string]string{
		"home":     "/",
		"about":    "/about",
		"models":   "/models",
		"work":     "/work",
		"research": "/research",
		"newsroom": "/newsroom",
		"team":     "/team",
		"contact":  "/contact",
		"privacy":  "/privacy",
		"terms":    "/terms",
	}

	var pages []models.Page
	ctrl.db.Preload("SEOSetting").Where("is_active = ?", true).Find(&pages)
	activePages := map[string]bool{}
	for _, p := range pages {
		activePages[p.Key] = true
		path, ok := pagePaths[p.Key]
		if !ok {
			continue
		}
		if p.SEOSetting != nil && !p.SEOSetting.RobotsIndex {
			continue
		}
		if p.Key == "models" && !isSettingTrue(settings, "robots_index_models") {
			continue
		}
		if p.Key == "work" && !isSettingTrue(settings, "robots_index_work") {
			continue
		}
		if p.Key == "research" && !isSettingTrue(settings, "robots_index_research") {
			continue
		}
		if p.Key == "newsroom" && !isSettingTrue(settings, "robots_index_newsroom") {
			continue
		}
		if p.Key == "team" && !isSettingTrue(settings, "robots_index_team") {
			continue
		}
		prio := "0.7"
		if p.Key == "home" {
			prio = "1.0"
		} else if p.Key == "models" || p.Key == "work" || p.Key == "research" {
			prio = "0.9"
		}
		urls = append(urls, sitemapURL{
			Loc:        baseURL + path,
			LastMod:    p.UpdatedAt.Format(time.DateOnly),
			ChangeFreq: "weekly",
			Priority:   prio,
		})
	}

	if activePages["models"] && isSettingTrue(settings, "robots_index_models") {
		var items []models.AIModel
		ctrl.db.Select("slug", "updated_at").Where("status = ?", "published").Find(&items)
		for _, it := range items {
			urls = append(urls, sitemapURL{Loc: baseURL + "/models/" + it.Slug, LastMod: it.UpdatedAt.Format(time.DateOnly), ChangeFreq: "weekly", Priority: "0.8"})
		}
	}
	if activePages["work"] && isSettingTrue(settings, "robots_index_work") {
		var items []models.WorkProject
		ctrl.db.Select("slug", "updated_at").Where("status = ?", "published").Find(&items)
		for _, it := range items {
			urls = append(urls, sitemapURL{Loc: baseURL + "/work/" + it.Slug, LastMod: it.UpdatedAt.Format(time.DateOnly), ChangeFreq: "monthly", Priority: "0.8"})
		}
	}
	if activePages["research"] && isSettingTrue(settings, "robots_index_research") {
		var items []models.Publication
		ctrl.db.Select("slug", "updated_at").Where("type = ? AND status = ?", models.PublicationTypeResearch, "published").Find(&items)
		for _, it := range items {
			urls = append(urls, sitemapURL{Loc: baseURL + "/research/" + it.Slug, LastMod: it.UpdatedAt.Format(time.DateOnly), ChangeFreq: "monthly", Priority: "0.8"})
		}
	}
	if activePages["newsroom"] && isSettingTrue(settings, "robots_index_newsroom") {
		var items []models.Publication
		ctrl.db.Select("slug", "updated_at").Where("type = ? AND status = ?", models.PublicationTypeNewsroom, "published").Find(&items)
		for _, it := range items {
			urls = append(urls, sitemapURL{Loc: baseURL + "/newsroom/" + it.Slug, LastMod: it.UpdatedAt.Format(time.DateOnly), ChangeFreq: "weekly", Priority: "0.7"})
		}
	}
	if activePages["team"] && isSettingTrue(settings, "robots_index_team") {
		var items []models.TeamMember
		ctrl.db.Select("team_members.slug", "team_members.updated_at").
			Joins("JOIN users u ON u.id = team_members.user_id AND u.is_active = ? AND u.deleted_at IS NULL", true).
			Where("team_members.is_published = ?", true).Find(&items)
		for _, it := range items {
			urls = append(urls, sitemapURL{Loc: baseURL + "/team/" + it.Slug, LastMod: it.UpdatedAt.Format(time.DateOnly), ChangeFreq: "monthly", Priority: "0.6"})
		}
	}

	doc := sitemapURLSet{
		Xmlns: "http://www.sitemaps.org/schemas/sitemap/0.9",
		URLs:  urls,
	}
	out, err := xml.MarshalIndent(doc, "", "  ")
	if err != nil {
		c.String(http.StatusInternalServerError, "Failed to generate sitemap")
		return
	}
	c.Data(http.StatusOK, "application/xml; charset=utf-8", append([]byte(xml.Header), out...))
}
