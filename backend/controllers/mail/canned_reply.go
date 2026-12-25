package mail

import (
	"net/http"
	"strconv"
	"strings"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type CannedReplyController struct {
	db *gorm.DB
}

func NewCannedReplyController(db *gorm.DB) *CannedReplyController {
	return &CannedReplyController{db: db}
}

func (ctrl *CannedReplyController) Index(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	var items []models.CannedReply
	ctrl.db.Where("scope = ? OR user_id = ?", models.CannedScopeShared, uid).
		Order("scope ASC, title ASC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "Saved replies", items)
}

func (ctrl *CannedReplyController) Store(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	var req struct {
		Scope    string `json:"scope"`
		Title    string `json:"title" binding:"required,min=2,max=120"`
		Category string `json:"category" binding:"max=60"`
		Subject  string `json:"subject" binding:"max=255"`
		BodyHTML string `json:"body_html"`
		BodyText string `json:"body_text"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	scope := models.CannedScopePersonal
	var ownerID *uint64 = &uid
	if strings.ToLower(req.Scope) == models.CannedScopeShared {
		if !isAdmin {
			helpers.RespondError(c, http.StatusForbidden, "Only admins can create shared replies")
			return
		}
		scope = models.CannedScopeShared
		ownerID = nil
	}
	bodyHTML := helpers.SanitizeHTML(req.BodyHTML)
	bodyText := strings.TrimSpace(req.BodyText)
	if bodyText == "" && bodyHTML != "" {
		bodyText = helpers.HTMLToPlainText(bodyHTML)
	}
	rec := models.CannedReply{
		UserID:   ownerID,
		Scope:    scope,
		Title:    helpers.StripCRLF(req.Title),
		Category: helpers.StripCRLF(req.Category),
		Subject:  helpers.StripCRLF(req.Subject),
		BodyHTML: bodyHTML,
		BodyText: bodyText,
	}
	if err := ctrl.db.Create(&rec).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to save reply template")
		return
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Saved reply created", rec)
}

func (ctrl *CannedReplyController) Update(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var rec models.CannedReply
	if err := ctrl.db.First(&rec, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Saved reply not found")
		return
	}
	if rec.Scope == models.CannedScopeShared && !isAdmin {
		helpers.RespondError(c, http.StatusForbidden, "Only admins can update shared replies")
		return
	}
	if rec.Scope == models.CannedScopePersonal && (rec.UserID == nil || *rec.UserID != uid) {
		helpers.RespondError(c, http.StatusForbidden, "Unauthorized")
		return
	}
	var req struct {
		Title    *string `json:"title"`
		Category *string `json:"category"`
		Subject  *string `json:"subject"`
		BodyHTML *string `json:"body_html"`
		BodyText *string `json:"body_text"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if req.Title != nil {
		rec.Title = helpers.StripCRLF(*req.Title)
	}
	if req.Category != nil {
		rec.Category = helpers.StripCRLF(*req.Category)
	}
	if req.Subject != nil {
		rec.Subject = helpers.StripCRLF(*req.Subject)
	}
	if req.BodyHTML != nil {
		rec.BodyHTML = helpers.SanitizeHTML(*req.BodyHTML)
	}
	if req.BodyText != nil {
		rec.BodyText = strings.TrimSpace(*req.BodyText)
	}
	if err := ctrl.db.Save(&rec).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update saved reply")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Saved reply updated", rec)
}

func (ctrl *CannedReplyController) Destroy(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var rec models.CannedReply
	if err := ctrl.db.First(&rec, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Saved reply not found")
		return
	}
	if rec.Scope == models.CannedScopeShared && !isAdmin {
		helpers.RespondError(c, http.StatusForbidden, "Only admins can delete shared replies")
		return
	}
	if rec.Scope == models.CannedScopePersonal && (rec.UserID == nil || *rec.UserID != uid) {
		helpers.RespondError(c, http.StatusForbidden, "Unauthorized")
		return
	}
	ctrl.db.Delete(&rec)
	helpers.RespondSuccess(c, http.StatusOK, "Saved reply deleted", nil)
}
