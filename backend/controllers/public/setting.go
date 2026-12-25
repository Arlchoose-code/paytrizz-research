package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SettingController struct {
	db *gorm.DB
}

func NewSettingController(db *gorm.DB) *SettingController {
	return &SettingController{db: db}
}

func (ctrl *SettingController) Index(c *gin.Context) {
	var rows []models.SiteSetting
	if err := ctrl.db.Where("is_public = ?", true).Find(&rows).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load settings")
		return
	}
	out := make(map[string]string, len(rows))
	for _, r := range rows {
		out[r.Key] = helpers.CleanJSONString(r.Value)
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get settings success", out)
}
