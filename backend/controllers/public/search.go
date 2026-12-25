package public

import (
	"net/http"
	"strings"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SearchController struct {
	db *gorm.DB
}

func NewSearchController(db *gorm.DB) *SearchController {
	return &SearchController{db: db}
}

type SearchHit struct {
	Type     string `json:"type"`
	Title    string `json:"title"`
	Subtitle string `json:"subtitle"`
	Href     string `json:"href"`
}

func (ctrl *SearchController) Index(c *gin.Context) {
	q := strings.TrimSpace(c.Query("q"))
	if len(q) < 2 {
		helpers.RespondSuccess(c, http.StatusOK, "Search results", gin.H{
			"models":   []SearchHit{},
			"work":     []SearchHit{},
			"research": []SearchHit{},
			"newsroom": []SearchHit{},
			"team":     []SearchHit{},
		})
		return
	}
	term := "%" + helpers.EscapeLike(q) + "%"

	activePages := map[string]bool{}
	var pages []models.Page
	ctrl.db.Select("`key`", "is_active").Find(&pages)
	for _, p := range pages {
		activePages[p.Key] = p.IsActive
	}

	modelHits := []SearchHit{}
	if activePages["models"] {
		var rows []models.AIModel
		ctrl.db.Select("slug", "name", "version", "summary").
			Where("status = ? AND (name LIKE ? OR summary LIKE ?)", "published", term, term).
			Order("is_featured DESC, published_at DESC").Limit(5).Find(&rows)
		for _, m := range rows {
			modelHits = append(modelHits, SearchHit{
				Type:     "model",
				Title:    m.Name,
				Subtitle: m.Summary,
				Href:     "/models/" + m.Slug,
			})
		}
	}

	workHits := []SearchHit{}
	if activePages["work"] {
		var rows []models.WorkProject
		ctrl.db.Select("slug", "title", "excerpt", "client_name").
			Where("status = ? AND (title LIKE ? OR excerpt LIKE ? OR client_name LIKE ?)", "published", term, term, term).
			Order("is_featured DESC, published_at DESC").Limit(5).Find(&rows)
		for _, w := range rows {
			workHits = append(workHits, SearchHit{
				Type:     "work",
				Title:    w.Title,
				Subtitle: w.Excerpt,
				Href:     "/work/" + w.Slug,
			})
		}
	}

	researchHits := []SearchHit{}
	if activePages["research"] {
		var rows []models.Publication
		ctrl.db.Select("slug", "title", "excerpt").
			Where("type = ? AND status = ? AND (title LIKE ? OR excerpt LIKE ?)", models.PublicationTypeResearch, "published", term, term).
			Order("is_featured DESC, published_at DESC").Limit(5).Find(&rows)
		for _, p := range rows {
			researchHits = append(researchHits, SearchHit{
				Type:     "research",
				Title:    p.Title,
				Subtitle: p.Excerpt,
				Href:     "/research/" + p.Slug,
			})
		}
	}

	newsroomHits := []SearchHit{}
	if activePages["newsroom"] {
		var rows []models.Publication
		ctrl.db.Select("slug", "title", "excerpt").
			Where("type = ? AND status = ? AND (title LIKE ? OR excerpt LIKE ?)", models.PublicationTypeNewsroom, "published", term, term).
			Order("is_featured DESC, published_at DESC").Limit(5).Find(&rows)
		for _, p := range rows {
			newsroomHits = append(newsroomHits, SearchHit{
				Type:     "newsroom",
				Title:    p.Title,
				Subtitle: p.Excerpt,
				Href:     "/newsroom/" + p.Slug,
			})
		}
	}

	teamHits := []SearchHit{}
	if activePages["team"] {
		var rows []models.TeamMember
		ctrl.db.Select("team_members.slug", "team_members.name", "team_members.role_title").
			Joins("JOIN users ON users.id = team_members.user_id").
			Where("team_members.is_published = ? AND users.is_active = ? AND users.deleted_at IS NULL AND (team_members.name LIKE ? OR team_members.role_title LIKE ? OR CAST(team_members.skills_json AS CHAR) LIKE ?)", true, true, term, term, term).
			Order("team_members.is_featured DESC, team_members.sort_order ASC").Limit(5).Find(&rows)
		for _, tm := range rows {
			teamHits = append(teamHits, SearchHit{
				Type:     "team",
				Title:    tm.Name,
				Subtitle: tm.RoleTitle,
				Href:     "/team/" + tm.Slug,
			})
		}
	}

	helpers.RespondSuccess(c, http.StatusOK, "Search results", gin.H{
		"models":   modelHits,
		"work":     workHits,
		"research": researchHits,
		"newsroom": newsroomHits,
		"team":     teamHits,
	})
}
