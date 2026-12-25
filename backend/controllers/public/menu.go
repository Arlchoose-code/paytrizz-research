package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type MenuController struct {
	db *gorm.DB
}

func NewMenuController(db *gorm.DB) *MenuController {
	return &MenuController{db: db}
}

func (ctrl *MenuController) Index(c *gin.Context) {
	location := c.Query("location")
	q := ctrl.db.Preload("Children", func(tx *gorm.DB) *gorm.DB {
		return tx.Where("is_active = ?", true).Order("sort_order ASC, id ASC")
	}).Where("is_active = ? AND parent_id IS NULL", true)
	if location == "header" || location == "footer" {
		q = q.Where("location = ?", location)
	}
	var items []models.MenuItem
	if err := q.Order("sort_order ASC, id ASC").Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load menus")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get menus success", items)
}
