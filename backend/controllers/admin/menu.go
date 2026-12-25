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

type MenuController struct {
	db            *gorm.DB
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
}

func NewMenuController(db *gorm.DB, revSvc *services.RevalidateService, auditSvc *services.AuditService) *MenuController {
	return &MenuController{db: db, revalidateSvc: revSvc, auditService: auditSvc}
}

func (ctrl *MenuController) Index(c *gin.Context) {
	q := ctrl.db.Model(&models.MenuItem{}).Preload("Children", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC, id ASC") }).Where("parent_id IS NULL")
	if loc := c.Query("location"); loc == "header" || loc == "footer" {
		q = q.Where("location = ?", loc)
	}
	var items []models.MenuItem
	q.Order("location ASC, sort_order ASC, id ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Get menus success", items)
}

func (ctrl *MenuController) Store(c *gin.Context) {
	var req structs.CreateMenuItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if !helpers.ValidateSafeURL(req.URL, true, false) {
		helpers.RespondError(c, http.StatusBadRequest, "Menu URL must be relative (/) or http(s)://")
		return
	}
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	item := models.MenuItem{
		Location:   req.Location,
		ParentID:   req.ParentID,
		Label:      helpers.StripCRLF(req.Label),
		URL:        req.URL,
		IsExternal: req.IsExternal,
		SortOrder:  req.SortOrder,
		IsActive:   active,
	}
	if err := ctrl.db.Create(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create menu item")
		return
	}
	ctrl.auditService.LogContext(c, "menus", "create", "menu_item", &item.ID, "Created menu "+item.Label, nil)
	ctrl.revalidateSvc.QueueTag("menus", nil)
	helpers.RespondSuccess(c, http.StatusCreated, "Menu item created", item)
}

func (ctrl *MenuController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid menu ID")
		return
	}
	var item models.MenuItem
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Menu item not found")
		return
	}
	var req structs.UpdateMenuItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if req.Location != nil {
		item.Location = *req.Location
	}
	if req.ParentID != nil {
		item.ParentID = req.ParentID
	}
	if req.Label != nil {
		item.Label = helpers.StripCRLF(*req.Label)
	}
	if req.URL != nil {
		if !helpers.ValidateSafeURL(*req.URL, true, false) {
			helpers.RespondError(c, http.StatusBadRequest, "Invalid URL scheme")
			return
		}
		item.URL = *req.URL
	}
	if req.IsExternal != nil {
		item.IsExternal = *req.IsExternal
	}
	if req.SortOrder != nil {
		item.SortOrder = *req.SortOrder
	}
	if req.IsActive != nil {
		item.IsActive = *req.IsActive
	}
	if err := ctrl.db.Save(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update menu item")
		return
	}
	ctrl.revalidateSvc.QueueTag("menus", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Menu item updated", item)
}

func (ctrl *MenuController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid menu ID")
		return
	}
	ctrl.db.Delete(&models.MenuItem{}, id)
	ctrl.revalidateSvc.QueueTag("menus", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Menu item deleted", nil)
}
