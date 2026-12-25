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

type CategoryController struct {
	db          *gorm.DB
	slugService *services.SlugService
	auditSvc    *services.AuditService
}

func NewCategoryController(db *gorm.DB, slugSvc *services.SlugService, auditSvc *services.AuditService) *CategoryController {
	return &CategoryController{db: db, slugService: slugSvc, auditSvc: auditSvc}
}

func (ctrl *CategoryController) Index(c *gin.Context) {
	q := ctrl.db.Model(&models.Category{})
	if scope := c.Query("scope"); scope != "" && scope != "all" {
		q = q.Where("scope = ?", scope)
	}
	var items []models.Category
	q.Order("scope ASC, sort_order ASC, name ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Get categories success", items)
}

func (ctrl *CategoryController) Store(c *gin.Context) {
	var req structs.CreateCategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	slug := services.Slugify(req.Name)
	var exists int64
	ctrl.db.Model(&models.Category{}).Where("scope = ? AND slug = ?", req.Scope, slug).Count(&exists)
	if exists > 0 {
		helpers.RespondError(c, http.StatusConflict, "Category already exists in this scope")
		return
	}
	item := models.Category{Scope: req.Scope, Name: helpers.StripCRLF(req.Name), Slug: slug, SortOrder: req.SortOrder}
	if err := ctrl.db.Create(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create category")
		return
	}
	ctrl.auditSvc.LogContext(c, "categories", "create", "category", &item.ID, "Created category "+item.Name, nil)
	helpers.RespondSuccess(c, http.StatusCreated, "Category created", item)
}

func (ctrl *CategoryController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var item models.Category
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Category not found")
		return
	}
	var req structs.UpdateCategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if req.Name != nil {
		item.Name = helpers.StripCRLF(*req.Name)
		item.Slug = services.Slugify(*req.Name)
	}
	if req.SortOrder != nil {
		item.SortOrder = *req.SortOrder
	}
	if err := ctrl.db.Save(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update category")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Category updated", item)
}

func (ctrl *CategoryController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	if err := ctrl.db.Delete(&models.Category{}, id).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete category")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Category deleted", nil)
}

type TagController struct {
	db          *gorm.DB
	slugService *services.SlugService
	auditSvc    *services.AuditService
}

func NewTagController(db *gorm.DB, slugSvc *services.SlugService, auditSvc *services.AuditService) *TagController {
	return &TagController{db: db, slugService: slugSvc, auditSvc: auditSvc}
}

func (ctrl *TagController) Index(c *gin.Context) {
	var items []models.Tag
	ctrl.db.Order("name ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Get tags success", items)
}

func (ctrl *TagController) Store(c *gin.Context) {
	var req structs.CreateTagRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	slug, err := ctrl.slugService.GenerateUniqueSlug("tags", req.Name, nil)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate slug")
		return
	}
	item := models.Tag{Name: helpers.StripCRLF(req.Name), Slug: slug}
	if err := ctrl.db.Create(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create tag")
		return
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Tag created", item)
}

func (ctrl *TagController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var item models.Tag
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Tag not found")
		return
	}
	var req structs.UpdateTagRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	item.Name = helpers.StripCRLF(req.Name)
	if slug, serr := ctrl.slugService.GenerateUniqueSlug("tags", req.Name, &item.ID); serr == nil {
		item.Slug = slug
	}
	if err := ctrl.db.Save(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update tag")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Tag updated", item)
}

func (ctrl *TagController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	if err := ctrl.db.Delete(&models.Tag{}, id).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete tag")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Tag deleted", nil)
}
