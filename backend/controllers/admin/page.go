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

type PageController struct {
	db            *gorm.DB
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
}

func NewPageController(db *gorm.DB, revSvc *services.RevalidateService, auditSvc *services.AuditService) *PageController {
	return &PageController{db: db, revalidateSvc: revSvc, auditService: auditSvc}
}

func (ctrl *PageController) Index(c *gin.Context) {
	var items []models.Page
	ctrl.db.Preload("SEOSetting.OGMedia").Order("id ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Get pages success", items)
}

func (ctrl *PageController) Show(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid page ID")
		return
	}
	var page models.Page
	if err := ctrl.db.
		Preload("Sections", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC, id ASC") }).
		Preload("SEOSetting.OGMedia").
		First(&page, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Page not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get page success", page)
}

func (ctrl *PageController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid page ID")
		return
	}
	var page models.Page
	if err := ctrl.db.First(&page, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Page not found")
		return
	}
	var req structs.UpdatePageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if req.Title != nil {
		page.Title = helpers.StripCRLF(*req.Title)
	}
	if req.IsActive != nil {
		page.IsActive = *req.IsActive
	}
	if err := ctrl.db.Save(&page).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update page")
		return
	}
	ctrl.auditService.LogContext(c, "pages", "update", "page", &page.ID, "Updated page "+page.Key, nil)
	ctrl.revalidateSvc.QueueTag("page-"+page.Key, nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Page updated", page)
}

func (ctrl *PageController) UpdateSection(c *gin.Context) {
	secID, err := strconv.ParseUint(c.Param("section_id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid section ID")
		return
	}
	var sec models.PageSection
	if err := ctrl.db.First(&sec, secID).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Section not found")
		return
	}
	var req structs.UpdatePageSectionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if req.Title != nil {
		sec.Title = helpers.StripCRLF(*req.Title)
	}
	if req.ContentJSON != nil {
		sec.ContentJSON = *req.ContentJSON
	}
	if req.SortOrder != nil {
		sec.SortOrder = *req.SortOrder
	}
	if req.IsActive != nil {
		sec.IsActive = *req.IsActive
	}
	if err := ctrl.db.Save(&sec).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update section")
		return
	}
	var page models.Page
	if err := ctrl.db.First(&page, sec.PageID).Error; err == nil {
		ctrl.revalidateSvc.QueueTag("page-"+page.Key, nil)
	}
	ctrl.auditService.LogContext(c, "pages", "update_section", "page_section", &sec.ID, "Updated section "+sec.Key, nil)
	helpers.RespondSuccess(c, http.StatusOK, "Section updated", sec)
}

func (ctrl *PageController) ReorderSections(c *gin.Context) {
	pageID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid page ID")
		return
	}
	var req structs.ReorderPageSectionsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		for i, sid := range req.SectionIDs {
			res := tx.Model(&models.PageSection{}).Where("id = ? AND page_id = ?", sid, pageID).Update("sort_order", i)
			if res.Error != nil {
				return res.Error
			}
		}
		return nil
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to reorder sections")
		return
	}
	var page models.Page
	if err := ctrl.db.First(&page, pageID).Error; err == nil {
		ctrl.revalidateSvc.QueueTag("page-"+page.Key, nil)
	}
	ctrl.auditService.LogContext(c, "pages", "reorder_sections", "page", &pageID, "Reordered page sections", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Sections reordered", nil)
}
