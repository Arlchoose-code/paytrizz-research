package public

import (
	"net/http"
	"strings"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type CategoryController struct {
	db *gorm.DB
}

func NewCategoryController(db *gorm.DB) *CategoryController {
	return &CategoryController{db: db}
}

func (ctrl *CategoryController) Index(c *gin.Context) {
	scope := c.Query("scope")
	q := ctrl.db.Model(&models.Category{})
	if scope != "" {
		q = q.Where("scope = ?", scope)
	}
	var items []models.Category
	if err := q.Order("sort_order ASC, name ASC").Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load categories")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get categories success", items)
}

type TagController struct {
	db *gorm.DB
}

func NewTagController(db *gorm.DB) *TagController {
	return &TagController{db: db}
}

type TagWithCount struct {
	ID         uint64 `json:"id"`
	Name       string `json:"name"`
	Slug       string `json:"slug"`
	UsageCount int64  `json:"usage_count"`
}

func (ctrl *TagController) Index(c *gin.Context) {
	scope := strings.ToLower(strings.TrimSpace(c.Query("scope")))
	search := strings.TrimSpace(c.Query("search"))

	if scope == "" {
		var items []models.Tag
		q := ctrl.db.Model(&models.Tag{})
		if search != "" {
			term := "%" + helpers.EscapeLike(search) + "%"
			q = q.Where("name LIKE ? OR slug LIKE ?", term, term)
		}
		if err := q.Order("name ASC").Find(&items).Error; err != nil {
			helpers.RespondError(c, http.StatusInternalServerError, "Failed to load tags")
			return
		}
		helpers.RespondSuccess(c, http.StatusOK, "Get tags success", items)
		return
	}

	var rows []TagWithCount
	q := ctrl.db.Table("tags t").Select("t.id, t.name, t.slug, COUNT(*) AS usage_count")
	switch scope {
	case "model":
		q = q.Joins("JOIN ai_model_tags jt ON jt.tag_id = t.id").
			Joins("JOIN ai_models m ON m.id = jt.model_id AND m.status = 'published' AND m.deleted_at IS NULL")
	case "work":
		q = q.Joins("JOIN work_project_tags jt ON jt.tag_id = t.id").
			Joins("JOIN work_projects w ON w.id = jt.project_id AND w.status = 'published' AND w.deleted_at IS NULL")
	case "research":
		q = q.Joins("JOIN publication_tags jt ON jt.tag_id = t.id").
			Joins("JOIN publications p ON p.id = jt.publication_id AND p.type = 'research' AND p.status = 'published' AND p.deleted_at IS NULL")
	case "newsroom":
		q = q.Joins("JOIN publication_tags jt ON jt.tag_id = t.id").
			Joins("JOIN publications p ON p.id = jt.publication_id AND p.type = 'newsroom' AND p.status = 'published' AND p.deleted_at IS NULL")
	default:
		helpers.RespondError(c, http.StatusBadRequest, "Invalid tag scope")
		return
	}
	if search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("t.name LIKE ? OR t.slug LIKE ?", term, term)
	}
	if err := q.Group("t.id, t.name, t.slug").Order("usage_count DESC, t.name ASC").Scan(&rows).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load scoped tags")
		return
	}
	if rows == nil {
		rows = []TagWithCount{}
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get tags success", rows)
}
