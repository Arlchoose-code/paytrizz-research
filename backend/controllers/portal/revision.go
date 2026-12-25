package portal

import (
	"encoding/json"
	"net/http"
	"strings"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

type RevisionController struct {
	db           *gorm.DB
	auditService *services.AuditService
}

func NewRevisionController(db *gorm.DB, auditSvc *services.AuditService) *RevisionController {
	return &RevisionController{db: db, auditService: auditSvc}
}

func (ctrl *RevisionController) Index(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	var items []models.ContentRevision
	ctrl.db.Where("submitted_by = ?", uid).Order("id DESC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "My revisions", items)
}

func (ctrl *RevisionController) canAccessEntity(uid uint64, isAdmin bool, entityType string, entityID uint64) bool {
	if isAdmin {
		return true
	}
	var tm models.TeamMember
	ctrl.db.Select("id").Where("user_id = ?", uid).First(&tm)

	switch entityType {
	case "model":
		var cnt int64
		ctrl.db.Model(&models.AIModel{}).
			Joins("LEFT JOIN ai_model_contributors amc ON amc.model_id = ai_models.id").
			Where("ai_models.id = ? AND (ai_models.created_by = ? OR amc.member_id = ?)", entityID, uid, tm.ID).
			Count(&cnt)
		return cnt > 0
	case "work":
		var cnt int64
		ctrl.db.Model(&models.WorkProject{}).
			Joins("LEFT JOIN work_project_contributors wpc ON wpc.project_id = work_projects.id").
			Where("work_projects.id = ? AND (work_projects.created_by = ? OR wpc.member_id = ?)", entityID, uid, tm.ID).
			Count(&cnt)
		return cnt > 0
	case "publication":
		var cnt int64
		ctrl.db.Model(&models.Publication{}).
			Joins("LEFT JOIN publication_contributors pc ON pc.publication_id = publications.id").
			Where("publications.id = ? AND (publications.created_by = ? OR pc.member_id = ?)", entityID, uid, tm.ID).
			Count(&cnt)
		return cnt > 0
	}
	return false
}

func (ctrl *RevisionController) Submit(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	var req structs.CreateContentRevisionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if !ctrl.canAccessEntity(uid, helpers.IsAdmin(c), req.EntityType, req.EntityID) {
		helpers.RespondError(c, http.StatusForbidden, "You do not have permission to propose revisions for this item")
		return
	}

	var pending int64
	ctrl.db.Model(&models.ContentRevision{}).
		Where("entity_type = ? AND entity_id = ? AND status = ?", req.EntityType, req.EntityID, "pending").
		Count(&pending)
	if pending > 0 {
		helpers.RespondError(c, http.StatusConflict, "There is already a pending revision for this item")
		return
	}

	// Strictly strip forbidden keys (like status, created_by, is_featured)
	var raw map[string]interface{}
	if err := json.Unmarshal(req.PayloadJSON, &raw); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid payload JSON")
		return
	}
	allowed := map[string]bool{"name": true, "title": true, "summary": true, "excerpt": true, "content": true, "challenge": true, "solution": true, "result": true}
	clean := map[string]interface{}{}
	for k, v := range raw {
		if !allowed[k] {
			continue
		}
		if s, ok := v.(string); ok && k == "content" {
			clean[k] = helpers.SanitizeHTML(s)
		} else {
			clean[k] = v
		}
	}
	cleanBytes, _ := json.Marshal(clean)

	rev := models.ContentRevision{
		EntityType:  req.EntityType,
		EntityID:    req.EntityID,
		SubmittedBy: uid,
		PayloadJSON: datatypes.JSON(cleanBytes),
		SummaryNote: strings.TrimSpace(req.SummaryNote),
		Status:      "pending",
	}
	if err := ctrl.db.Create(&rev).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to submit revision")
		return
	}
	ctrl.auditService.LogContext(c, "revisions", "submit", "content_revision", &rev.ID, "Submitted revision for "+req.EntityType, nil)
	services.NewNotificationService(ctrl.db).NotifyAdmins(
		"revision",
		"Revision proposed ("+req.EntityType+")",
		rev.SummaryNote,
		"/admin/approvals?status=pending",
	)
	helpers.RespondSuccess(c, http.StatusCreated, "Revision submitted for admin review", rev)
}
