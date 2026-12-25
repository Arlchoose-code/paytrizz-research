package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type PageController struct {
	db *gorm.DB
}

func NewPageController(db *gorm.DB) *PageController {
	return &PageController{db: db}
}

func (ctrl *PageController) Show(c *gin.Context) {
	key := c.Param("key")
	var page models.Page
	if err := ctrl.db.
		Preload("Sections", func(tx *gorm.DB) *gorm.DB {
			return tx.Where("is_active = ?", true).Order("sort_order ASC, id ASC")
		}).
		Preload("SEOSetting.OGMedia").
		Where("`key` = ? AND is_active = ?", key, true).
		First(&page).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Page not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get page success", page)
}
