package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type WorkProjectController struct {
	db *gorm.DB
}

func NewWorkProjectController(db *gorm.DB) *WorkProjectController {
	return &WorkProjectController{db: db}
}

func (ctrl *WorkProjectController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 12)
	q := ctrl.db.Model(&models.WorkProject{}).
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member.AvatarMedia").
		Preload("Tags").
		Where("status = ?", "published")

	if catSlug := c.Query("category"); catSlug != "" {
		var cat models.Category
		if err := ctrl.db.Where("scope = ? AND slug = ?", "work", catSlug).First(&cat).Error; err != nil {
			helpers.RespondPaginated(c, "Get work projects success", helpers.BuildPaginated(page, perPage, 0, []models.WorkProject{}))
			return
		}
		q = q.Where("category_id = ?", cat.ID)
	}
	if tagSlug := c.Query("tag"); tagSlug != "" {
		var tag models.Tag
		if err := ctrl.db.Where("slug = ?", tagSlug).First(&tag).Error; err != nil {
			helpers.RespondPaginated(c, "Get work projects success", helpers.BuildPaginated(page, perPage, 0, []models.WorkProject{}))
			return
		}
		q = q.Joins("JOIN work_project_tags wpt ON wpt.project_id = work_projects.id AND wpt.tag_id = ?", tag.ID)
	}
	if c.Query("featured") == "true" {
		q = q.Where("is_featured = ?", true)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(title LIKE ? OR excerpt LIKE ? OR client_name LIKE ?)", term, term, term)
	}

	var total int64
	q.Count(&total)
	var items []models.WorkProject
	if err := q.Order("is_featured DESC, published_at DESC, id DESC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load work projects")
		return
	}
	for i := range items {
		items[i].Author = nil
		items[i].Reviewer = nil
		items[i].Content = helpers.SanitizeHTML(items[i].Content)
	}
	helpers.RespondPaginated(c, "Get work projects success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *WorkProjectController) Show(c *gin.Context) {
	slug := c.Param("slug")
	var item models.WorkProject
	if err := ctrl.db.
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member.AvatarMedia").
		Preload("Images", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Images.Media").
		Preload("Tags").
		Where("slug = ? AND status = ?", slug, "published").
		First(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Project not found")
		return
	}
	item.Author = nil
	item.Reviewer = nil
	item.Content = helpers.SanitizeHTML(item.Content)
	helpers.RespondSuccess(c, http.StatusOK, "Get work project success", item)
}
