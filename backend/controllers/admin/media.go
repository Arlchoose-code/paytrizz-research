package admin

import (
	"mime"
	"net/http"
	"strconv"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type MediaController struct {
	db            *gorm.DB
	uploadService *services.UploadService
	auditService  *services.AuditService
}

func NewMediaController(db *gorm.DB, uploadService *services.UploadService, auditService *services.AuditService) *MediaController {
	return &MediaController{db: db, uploadService: uploadService, auditService: auditService}
}

func (ctrl *MediaController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 24)
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}

	q := ctrl.db.Model(&models.Media{})
	// Strict typed role check (fixes Go string vs UserRole isolation bypass forever!)
	if !helpers.IsAdmin(c) || c.Query("own") == "1" {
		q = q.Where("uploaded_by_id = ?", uid)
	}
	if module := c.Query("module"); module != "" && module != "all" {
		q = q.Where("module = ?", module)
	}
	if kind := c.Query("kind"); kind != "" && kind != "all" {
		q = q.Where("kind = ?", kind)
	}
	if vis := c.Query("visibility"); vis == models.MediaVisibilityPublic || vis == models.MediaVisibilityPrivate {
		q = q.Where("visibility = ?", vis)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(original_name LIKE ? OR alt_text LIKE ?)", term, term)
	}

	var total int64
	q.Count(&total)
	var items []models.Media
	if err := q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load media")
		return
	}
	helpers.RespondPaginated(c, "Get media success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *MediaController) Store(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	fh, err := c.FormFile("file")
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "No file uploaded")
		return
	}
	module := c.DefaultPostForm("module", "work")
	visibility := c.DefaultPostForm("visibility", models.MediaVisibilityPublic)
	altText := c.PostForm("alt_text")

	if !helpers.IsAdmin(c) && (module == "setting" || module == "page") {
		helpers.RespondError(c, http.StatusForbidden, "Members cannot upload to this module")
		return
	}

	media, err := ctrl.uploadService.SaveUploadedFile(fh, module, visibility, altText, &uid)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	ctrl.auditService.LogContext(c, "media", "upload", "media", &media.ID, "Uploaded "+media.OriginalName, nil)
	helpers.RespondSuccess(c, http.StatusCreated, "File uploaded successfully", media)
}

func (ctrl *MediaController) Show(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid media ID")
		return
	}
	uid, _ := helpers.GetUserID(c)
	var m models.Media
	if err := ctrl.db.First(&m, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Media not found")
		return
	}
	if !helpers.IsAdmin(c) && (m.UploadedByID == nil || *m.UploadedByID != uid) {
		helpers.RespondError(c, http.StatusForbidden, "Unauthorized")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get media success", m)
}

func (ctrl *MediaController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid media ID")
		return
	}
	uid, _ := helpers.GetUserID(c)
	var m models.Media
	if err := ctrl.db.First(&m, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Media not found")
		return
	}
	if !helpers.IsAdmin(c) && (m.UploadedByID == nil || *m.UploadedByID != uid) {
		helpers.RespondError(c, http.StatusForbidden, "Unauthorized")
		return
	}
	var req structs.UpdateMediaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	m.AltText = helpers.StripCRLF(req.AltText)
	if err := ctrl.db.Save(&m).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update media")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Media updated", m)
}

func (ctrl *MediaController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid media ID")
		return
	}
	uid, _ := helpers.GetUserID(c)
	var m models.Media
	if err := ctrl.db.First(&m, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Media not found")
		return
	}
	if !helpers.IsAdmin(c) && (m.UploadedByID == nil || *m.UploadedByID != uid) {
		helpers.RespondError(c, http.StatusForbidden, "You do not have permission to delete this media")
		return
	}
	if err := ctrl.uploadService.DeleteMedia(m.ID); err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete media")
		return
	}
	ctrl.auditService.LogContext(c, "media", "delete", "media", &m.ID, "Deleted "+m.OriginalName, nil)
	helpers.RespondSuccess(c, http.StatusOK, "Media deleted", nil)
}

func (ctrl *MediaController) DownloadPrivate(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid media ID")
		return
	}
	uid, _ := helpers.GetUserID(c)
	var m models.Media
	if err := ctrl.db.First(&m, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Media not found")
		return
	}
	if !helpers.IsAdmin(c) && (m.UploadedByID == nil || *m.UploadedByID != uid) {
		helpers.RespondError(c, http.StatusForbidden, "Unauthorized")
		return
	}
	phys, err := ctrl.uploadService.ResolvePhysicalPath(m.PathOriginal, m.Visibility)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid file path")
		return
	}
	c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": m.OriginalName}))
	c.Header("Content-Type", m.Mime)
	c.File(phys)
}
