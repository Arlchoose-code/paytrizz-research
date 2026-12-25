package admin

import (
	"net/http"
	"strconv"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type AnalyticsController struct {
	db *gorm.DB
}

func NewAnalyticsController(db *gorm.DB) *AnalyticsController {
	return &AnalyticsController{db: db}
}

func (ctrl *AnalyticsController) Summary(c *gin.Context) {
	days := 30
	if d, err := strconv.Atoi(c.Query("days")); err == nil && d >= 7 && d <= 90 {
		days = d
	}

	now := time.Now()
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	since7 := now.AddDate(0, 0, -6).Format("2006-01-02")
	since30 := now.AddDate(0, 0, -29).Format("2006-01-02")
	sinceRange := now.AddDate(0, 0, -(days - 1)).Format("2006-01-02")
	prevStart := now.AddDate(0, 0, -(2*days - 1)).Format("2006-01-02")
	prevEnd := now.AddDate(0, 0, -days).Format("2006-01-02")
	sinceTime := todayStart.AddDate(0, 0, -(days - 1))

	var total7d, total30d, totalRange, prevRangeTotal uint64
	ctrl.db.Raw("SELECT COALESCE(SUM(views), 0) FROM page_views WHERE view_date >= ?", since7).Scan(&total7d)
	ctrl.db.Raw("SELECT COALESCE(SUM(views), 0) FROM page_views WHERE view_date >= ?", since30).Scan(&total30d)
	ctrl.db.Raw("SELECT COALESCE(SUM(views), 0) FROM page_views WHERE view_date >= ?", sinceRange).Scan(&totalRange)
	ctrl.db.Raw("SELECT COALESCE(SUM(views), 0) FROM page_views WHERE view_date >= ? AND view_date <= ?", prevStart, prevEnd).Scan(&prevRangeTotal)

	type dayRow struct {
		ViewDate string `json:"date"`
		Views    uint64 `json:"views"`
	}
	var rawDays []dayRow
	ctrl.db.Raw(
		"SELECT DATE_FORMAT(view_date, '%Y-%m-%d') AS view_date, COALESCE(SUM(views), 0) AS views FROM page_views WHERE view_date >= ? GROUP BY DATE_FORMAT(view_date, '%Y-%m-%d') ORDER BY view_date ASC",
		sinceRange,
	).Scan(&rawDays)
	dayMap := map[string]uint64{}
	for _, r := range rawDays {
		dayMap[r.ViewDate] = r.Views
	}
	daily := make([]dayRow, 0, days)
	peakDay := dayRow{ViewDate: sinceRange, Views: 0}
	for i := days - 1; i >= 0; i-- {
		k := now.AddDate(0, 0, -i).Format("2006-01-02")
		v := dayMap[k]
		daily = append(daily, dayRow{ViewDate: k, Views: v})
		if v >= peakDay.Views {
			peakDay = dayRow{ViewDate: k, Views: v}
		}
	}

	type typeRow struct {
		EntityType string `json:"entity_type"`
		Views      uint64 `json:"views"`
	}
	byType := make([]typeRow, 0)
	ctrl.db.Raw(
		"SELECT entity_type, COALESCE(SUM(views), 0) AS views FROM page_views WHERE view_date >= ? GROUP BY entity_type ORDER BY views DESC",
		sinceRange,
	).Scan(&byType)

	type mailDirRow struct {
		Day       string `json:"day"`
		Direction string `json:"direction"`
		Cnt       uint64 `json:"cnt"`
	}
	var mailRows []mailDirRow
	ctrl.db.Raw(
		"SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, direction, COUNT(*) AS cnt FROM mail_messages WHERE created_at >= ? GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d'), direction",
		sinceTime,
	).Scan(&mailRows)
	sentMap := map[string]uint64{}
	recvMap := map[string]uint64{}
	for _, r := range mailRows {
		if r.Direction == models.MailDirectionOutbound {
			sentMap[r.Day] = r.Cnt
		} else if r.Direction == models.MailDirectionInbound {
			recvMap[r.Day] = r.Cnt
		}
	}

	type inqDayRow struct {
		Day string `json:"day"`
		Cnt uint64 `json:"cnt"`
	}
	var inqRows []inqDayRow
	ctrl.db.Raw(
		"SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, COUNT(*) AS cnt FROM inquiries WHERE created_at >= ? GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')",
		sinceTime,
	).Scan(&inqRows)
	inqMap := map[string]uint64{}
	for _, r := range inqRows {
		inqMap[r.Day] = r.Cnt
	}

	type activityRow struct {
		Date         string `json:"date"`
		MailSent     uint64 `json:"mail_sent"`
		MailReceived uint64 `json:"mail_received"`
		Inquiries    uint64 `json:"inquiries"`
	}
	activityDaily := make([]activityRow, 0, days)
	for i := days - 1; i >= 0; i-- {
		k := now.AddDate(0, 0, -i).Format("2006-01-02")
		activityDaily = append(activityDaily, activityRow{
			Date:         k,
			MailSent:     sentMap[k],
			MailReceived: recvMap[k],
			Inquiries:    inqMap[k],
		})
	}

	type topRow struct {
		EntityType string `json:"entity_type"`
		EntitySlug string `json:"entity_slug"`
		Views      uint64 `json:"views"`
		Title      string `json:"title"`
		Href       string `json:"href"`
	}
	top := make([]topRow, 0)
	ctrl.db.Raw(
		"SELECT entity_type, entity_slug, COALESCE(SUM(views), 0) AS views FROM page_views WHERE view_date >= ? GROUP BY entity_type, entity_slug ORDER BY views DESC LIMIT 10",
		sinceRange,
	).Scan(&top)

	for i := range top {
		slug := top[i].EntitySlug
		switch top[i].EntityType {
		case "model":
			var m models.AIModel
			if err := ctrl.db.Select("name").Where("slug = ?", slug).First(&m).Error; err == nil {
				top[i].Title = m.Name
			}
			top[i].Href = "/models/" + slug
		case "work":
			var w models.WorkProject
			if err := ctrl.db.Select("title").Where("slug = ?", slug).First(&w).Error; err == nil {
				top[i].Title = w.Title
			}
			top[i].Href = "/work/" + slug
		case "research":
			var p models.Publication
			if err := ctrl.db.Select("title").Where("slug = ?", slug).First(&p).Error; err == nil {
				top[i].Title = p.Title
			}
			top[i].Href = "/research/" + slug
		case "newsroom":
			var p models.Publication
			if err := ctrl.db.Select("title").Where("slug = ?", slug).First(&p).Error; err == nil {
				top[i].Title = p.Title
			}
			top[i].Href = "/newsroom/" + slug
		case "team":
			var tm models.TeamMember
			if err := ctrl.db.Select("name").Where("slug = ?", slug).First(&tm).Error; err == nil {
				top[i].Title = tm.Name
			}
			top[i].Href = "/team/" + slug
		}
		if top[i].Title == "" {
			top[i].Title = slug
		}
	}

	helpers.RespondSuccess(c, http.StatusOK, "Analytics summary", gin.H{
		"days":             days,
		"total_7d":         total7d,
		"total_30d":        total30d,
		"total_range":      totalRange,
		"prev_range_total": prevRangeTotal,
		"peak_day":         peakDay,
		"by_type":          byType,
		"daily":            daily,
		"activity_daily":   activityDaily,
		"top_content":      top,
	})
}
