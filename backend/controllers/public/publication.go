package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type PublicationController struct {
	db *gorm.DB
}

func NewPublicationController(db *gorm.DB) *PublicationController {
	return &PublicationController{db: db}
}

func (ctrl *PublicationController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 12)
	pubType := c.Query("type")
	q := ctrl.db.Model(&models.Publication{}).
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member.AvatarMedia").
		Preload("Tags").
		Where("status = ?", "published")

	if pubType == models.PublicationTypeResearch || pubType == models.PublicationTypeNewsroom {
		q = q.Where("type = ?", pubType)
	}
	if catSlug := c.Query("category"); catSlug != "" {
		var cat models.Category
		catQuery := ctrl.db.Where("slug = ?", catSlug)
		if pubType != "" {
			catQuery = catQuery.Where("scope = ?", pubType)
		}
		if err := catQuery.First(&cat).Error; err != nil {
			helpers.RespondPaginated(c, "Get publications success", helpers.BuildPaginated(page, perPage, 0, []models.Publication{}))
			return
		}
		q = q.Where("category_id = ?", cat.ID)
	}
	if tagSlug := c.Query("tag"); tagSlug != "" {
		var tag models.Tag
		if err := ctrl.db.Where("slug = ?", tagSlug).First(&tag).Error; err != nil {
			helpers.RespondPaginated(c, "Get publications success", helpers.BuildPaginated(page, perPage, 0, []models.Publication{}))
			return
		}
		q = q.Joins("JOIN publication_tags pt ON pt.publication_id = publications.id AND pt.tag_id = ?", tag.ID)
	}
	if c.Query("featured") == "true" {
		q = q.Where("is_featured = ?", true)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(title LIKE ? OR excerpt LIKE ?)", term, term)
	}

	var total int64
	q.Count(&total)
	var items []models.Publication
	if err := q.Order("is_featured DESC, published_at DESC, id DESC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load publications")
		return
	}
	for i := range items {
		items[i].Author = nil
		items[i].Reviewer = nil
		items[i].Content = helpers.SanitizeHTML(items[i].Content)
	}
	helpers.RespondPaginated(c, "Get publications success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *PublicationController) Show(c *gin.Context) {
	slug := c.Param("slug")
	var item models.Publication
	q := ctrl.db.
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member.AvatarMedia").
		Preload("Tags").
		Where("slug = ? AND status = ?", slug, "published")
	if pubType := c.Query("type"); pubType == models.PublicationTypeResearch || pubType == models.PublicationTypeNewsroom {
		q = q.Where("type = ?", pubType)
	}
	if err := q.First(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Publication not found")
		return
	}
	item.Author = nil
	item.Reviewer = nil
	item.Content = helpers.SanitizeHTML(item.Content)
	helpers.RespondSuccess(c, http.StatusOK, "Get publication success", item)
}
