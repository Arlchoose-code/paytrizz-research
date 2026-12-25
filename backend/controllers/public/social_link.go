package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SocialLinkController struct {
	db *gorm.DB
}

func NewSocialLinkController(db *gorm.DB) *SocialLinkController {
	return &SocialLinkController{db: db}
}

func (ctrl *SocialLinkController) Index(c *gin.Context) {
	var links []models.SocialLink
	if err := ctrl.db.Where("is_active = ?", true).Order("sort_order ASC, id ASC").Find(&links).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load social links")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get social links success", links)
}
