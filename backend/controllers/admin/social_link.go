package admin

import (
	"net/http"
	"strconv"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SocialLinkController struct {
	db            *gorm.DB
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
}

func NewSocialLinkController(db *gorm.DB, revSvc *services.RevalidateService, auditSvc *services.AuditService) *SocialLinkController {
	return &SocialLinkController{db: db, revalidateSvc: revSvc, auditService: auditSvc}
}

func (ctrl *SocialLinkController) Index(c *gin.Context) {
	var items []models.SocialLink
	ctrl.db.Order("sort_order ASC, id ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Get social links success", items)
}

func (ctrl *SocialLinkController) Store(c *gin.Context) {
	var req structs.CreateSocialLinkRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if !helpers.ValidateSafeURL(req.URL, false, false) {
		helpers.RespondError(c, http.StatusBadRequest, "Social URL must use http:// or https://")
		return
	}
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	item := models.SocialLink{
		Platform:  helpers.StripCRLF(req.Platform),
		Label:     helpers.StripCRLF(req.Label),
		IconName:  helpers.StripCRLF(req.IconName),
		URL:       req.URL,
		SortOrder: req.SortOrder,
		IsActive:  active,
	}
	if err := ctrl.db.Create(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create social link")
		return
	}
	ctrl.auditService.LogContext(c, "socials", "create", "social_link", &item.ID, "Created social "+item.Label, nil)
	ctrl.revalidateSvc.QueueTag("socials", nil)
	helpers.RespondSuccess(c, http.StatusCreated, "Social link created", item)
}

func (ctrl *SocialLinkController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var item models.SocialLink
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Social link not found")
		return
	}
	var req structs.UpdateSocialLinkRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if req.Platform != nil {
		item.Platform = helpers.StripCRLF(*req.Platform)
	}
	if req.Label != nil {
		item.Label = helpers.StripCRLF(*req.Label)
	}
	if req.IconName != nil {
		item.IconName = helpers.StripCRLF(*req.IconName)
	}
	if req.URL != nil {
		if !helpers.ValidateSafeURL(*req.URL, false, false) {
			helpers.RespondError(c, http.StatusBadRequest, "Invalid URL scheme")
			return
		}
		item.URL = *req.URL
	}
	if req.SortOrder != nil {
		item.SortOrder = *req.SortOrder
	}
	if req.IsActive != nil {
		item.IsActive = *req.IsActive
	}
	if err := ctrl.db.Save(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update social link")
		return
	}
	ctrl.revalidateSvc.QueueTag("socials", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Social link updated", item)
}

func (ctrl *SocialLinkController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	ctrl.db.Delete(&models.SocialLink{}, id)
	ctrl.revalidateSvc.QueueTag("socials", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Social link deleted", nil)
}
