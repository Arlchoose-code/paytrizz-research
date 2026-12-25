package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type AIModelController struct {
	db *gorm.DB
}

func NewAIModelController(db *gorm.DB) *AIModelController {
	return &AIModelController{db: db}
}

func (ctrl *AIModelController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 12)
	q := ctrl.db.Model(&models.AIModel{}).
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member.AvatarMedia").
		Preload("Tags").
		Where("status = ?", "published")

	if catSlug := c.Query("category"); catSlug != "" {
		var cat models.Category
		if err := ctrl.db.Where("scope = ? AND slug = ?", "model", catSlug).First(&cat).Error; err != nil {
			helpers.RespondPaginated(c, "Get models success", helpers.BuildPaginated(page, perPage, 0, []models.AIModel{}))
			return
		}
		q = q.Where("category_id = ?", cat.ID)
	}
	if tagSlug := c.Query("tag"); tagSlug != "" {
		var tag models.Tag
		if err := ctrl.db.Where("slug = ?", tagSlug).First(&tag).Error; err != nil {
			helpers.RespondPaginated(c, "Get models success", helpers.BuildPaginated(page, perPage, 0, []models.AIModel{}))
			return
		}
		q = q.Joins("JOIN ai_model_tags amt ON amt.model_id = ai_models.id AND amt.tag_id = ?", tag.ID)
	}
	if c.Query("featured") == "true" {
		q = q.Where("is_featured = ?", true)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(name LIKE ? OR summary LIKE ? OR params_label LIKE ?)", term, term, term)
	}

	var total int64
	q.Count(&total)
	var items []models.AIModel
	if err := q.Order("is_featured DESC, published_at DESC, id DESC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load models")
		return
	}
	for i := range items {
		items[i].Author = nil
		items[i].Reviewer = nil
		items[i].Content = helpers.SanitizeHTML(items[i].Content)
	}
	helpers.RespondPaginated(c, "Get models success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *AIModelController) Show(c *gin.Context) {
	slug := c.Param("slug")
	var item models.AIModel
	if err := ctrl.db.
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member.AvatarMedia").
		Preload("Tags").
		Where("slug = ? AND status = ?", slug, "published").
		First(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Model not found")
		return
	}
	item.Author = nil
	item.Reviewer = nil
	item.Content = helpers.SanitizeHTML(item.Content)
	helpers.RespondSuccess(c, http.StatusOK, "Get model success", item)
}
