package admin

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type SEOSettingController struct {
	db            *gorm.DB
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
}

func NewSEOSettingController(db *gorm.DB, revSvc *services.RevalidateService, auditSvc *services.AuditService) *SEOSettingController {
	return &SEOSettingController{db: db, revalidateSvc: revSvc, auditService: auditSvc}
}

func (ctrl *SEOSettingController) Index(c *gin.Context) {
	var items []models.SEOSetting
	ctrl.db.Preload("OGMedia").Order("page_key ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Get SEO settings success", items)
}

func (ctrl *SEOSettingController) Show(c *gin.Context) {
	key := c.Param("page_key")
	var item models.SEOSetting
	if err := ctrl.db.Preload("OGMedia").Where("page_key = ?", key).First(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "SEO setting not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get SEO setting success", item)
}

func (ctrl *SEOSettingController) Update(c *gin.Context) {
	key := c.Param("page_key")
	var req structs.UpdateSEOSettingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	var item models.SEOSetting
	err := ctrl.db.Where("page_key = ?", key).First(&item).Error
	if err != nil {
		item = models.SEOSetting{PageKey: key, Title: key, RobotsIndex: true}
	}
	if req.Title != nil {
		item.Title = helpers.StripCRLF(*req.Title)
	}
	if req.Description != nil {
		item.Description = helpers.StripCRLF(*req.Description)
	}
	if req.ClearOG {
		item.OGMediaID = nil
	} else if req.OGMediaID != nil {
		item.OGMediaID = req.OGMediaID
	}
	if req.RobotsIndex != nil {
		item.RobotsIndex = *req.RobotsIndex
	}

	if err := ctrl.db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "page_key"}},
		DoUpdates: clause.AssignmentColumns([]string{"title", "description", "og_media_id", "robots_index", "updated_at"}),
	}).Create(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update SEO setting")
		return
	}

	ctrl.auditService.LogContext(c, "seo", "update", "seo_setting", &item.ID, "Updated SEO for "+key, nil)
	ctrl.revalidateSvc.QueueTag("seo", nil)
	ctrl.revalidateSvc.QueueTag("page-"+key, nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "SEO setting saved", item)
}
