package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SEOController struct {
	db *gorm.DB
}

func NewSEOController(db *gorm.DB) *SEOController {
	return &SEOController{db: db}
}

func (ctrl *SEOController) Show(c *gin.Context) {
	pageKey := c.Param("page_key")
	var setting models.SEOSetting
	if err := ctrl.db.Preload("OGMedia").Where("page_key = ?", pageKey).First(&setting).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "SEO setting not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get SEO setting success", setting)
}
