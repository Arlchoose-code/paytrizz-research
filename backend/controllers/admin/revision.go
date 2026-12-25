package admin

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type RevisionController struct {
	db            *gorm.DB
	slugService   *services.SlugService
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
	outboxService *services.EmailOutboxService
}

func NewRevisionController(db *gorm.DB, slugSvc *services.SlugService, revSvc *services.RevalidateService, auditSvc *services.AuditService, outboxSvc *services.EmailOutboxService) *RevisionController {
	return &RevisionController{db: db, slugService: slugSvc, revalidateSvc: revSvc, auditService: auditSvc, outboxService: outboxSvc}
}

func (ctrl *RevisionController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 20)
	q := ctrl.db.Model(&models.ContentRevision{}).Preload("Submitter").Preload("Reviewer")
	if status := c.Query("status"); status != "" && status != "all" {
		q = q.Where("status = ?", status)
	}
	if et := c.Query("entity_type"); et != "" && et != "all" {
		q = q.Where("entity_type = ?", et)
	}
	var total int64
	q.Count(&total)
	var items []models.ContentRevision
	q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items)
	helpers.RespondPaginated(c, "Get revisions success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *RevisionController) Show(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid revision ID")
		return
	}
	var rev models.ContentRevision
	if err := ctrl.db.Preload("Submitter").First(&rev, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Revision not found")
		return
	}
	var live interface{}
	switch rev.EntityType {
	case "model":
		var m models.AIModel
		if ctrl.db.First(&m, rev.EntityID).Error == nil {
			live = m
		}
	case "work":
		var w models.WorkProject
		if ctrl.db.First(&w, rev.EntityID).Error == nil {
			live = w
		}
	case "publication":
		var p models.Publication
		if ctrl.db.First(&p, rev.EntityID).Error == nil {
			live = p
		}
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get revision success", gin.H{
		"revision":     rev,
		"live_content": live,
	})
}

func (ctrl *RevisionController) Review(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid revision ID")
		return
	}
	var req structs.ReviewContentRevisionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	actorID, _ := helpers.GetUserID(c)
	var rev models.ContentRevision
	var targetTitle, publicPath, portalPath string

	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&rev, id).Error; err != nil {
			return err
		}
		if rev.Status != "pending" {
			return gorm.ErrInvalidData
		}
		var payload map[string]interface{}
		_ = json.Unmarshal(rev.PayloadJSON, &payload)

		now := time.Now()
		// Populate metadata for both approved and rejected notifications.
		switch rev.EntityType {
		case "model":
			var m models.AIModel
			if err := tx.First(&m, rev.EntityID).Error; err != nil {
				return err
			}
			targetTitle, publicPath, portalPath = m.Name, "/models/"+m.Slug, "/portal/revisions"
			if req.Decision == "approved" {
				if v, ok := payload["name"].(string); ok && strings.TrimSpace(v) != "" {
					m.Name = helpers.StripCRLF(v)
					targetTitle = m.Name
				}
				if v, ok := payload["summary"].(string); ok {
					m.Summary = strings.TrimSpace(v)
				}
				if v, ok := payload["content"].(string); ok {
					m.Content = helpers.SanitizeHTML(v)
				}
				if err := tx.Save(&m).Error; err != nil {
					return err
				}
			}
		case "work":
			var w models.WorkProject
			if err := tx.First(&w, rev.EntityID).Error; err != nil {
				return err
			}
			targetTitle, publicPath, portalPath = w.Title, "/work/"+w.Slug, "/portal/revisions"
			if req.Decision == "approved" {
				if v, ok := payload["title"].(string); ok && strings.TrimSpace(v) != "" {
					w.Title = helpers.StripCRLF(v)
					targetTitle = w.Title
				}
				if v, ok := payload["excerpt"].(string); ok {
					w.Excerpt = strings.TrimSpace(v)
				}
				if v, ok := payload["content"].(string); ok {
					w.Content = helpers.SanitizeHTML(v)
				}
				if v, ok := payload["challenge"].(string); ok {
					w.Challenge = strings.TrimSpace(v)
				}
				if v, ok := payload["solution"].(string); ok {
					w.Solution = strings.TrimSpace(v)
				}
				if v, ok := payload["result"].(string); ok {
					w.Result = strings.TrimSpace(v)
				}
				if err := tx.Save(&w).Error; err != nil {
					return err
				}
			}
		case "publication":
			var p models.Publication
			if err := tx.First(&p, rev.EntityID).Error; err != nil {
				return err
			}
			targetTitle, publicPath, portalPath = p.Title, "/"+p.Type+"/"+p.Slug, "/portal/revisions"
			if req.Decision == "approved" {
				if v, ok := payload["title"].(string); ok && strings.TrimSpace(v) != "" {
					p.Title = helpers.StripCRLF(v)
					targetTitle = p.Title
				}
				if v, ok := payload["excerpt"].(string); ok {
					p.Excerpt = strings.TrimSpace(v)
				}
				if v, ok := payload["content"].(string); ok {
					p.Content = helpers.SanitizeHTML(v)
					p.ReadingMinutes = helpers.ComputeReadingMinutes(p.Content)
				}
				if err := tx.Save(&p).Error; err != nil {
					return err
				}
			}
		}

		return tx.Model(&rev).Updates(map[string]interface{}{
			"status":      req.Decision,
			"reviewed_by": actorID,
			"reviewed_at": now,
			"review_note": strings.TrimSpace(req.ReviewNote),
		}).Error
	})
	if err != nil {
		if err == gorm.ErrInvalidData {
			helpers.RespondError(c, http.StatusConflict, "Revision has already been reviewed")
			return
		}
		helpers.RespondError(c, http.StatusBadRequest, "Failed to review revision")
		return
	}

	if targetTitle != "" {
		sendContentReviewEmail(ctrl.db, ctrl.outboxService, rev.SubmittedBy, rev.EntityType, rev.EntityID, targetTitle, req.Decision, req.ReviewNote, publicPath, portalPath)
	}
	ctrl.auditService.LogContext(c, "revisions", req.Decision, "content_revision", &rev.ID, "Reviewed revision #"+strconv.FormatUint(rev.ID, 10), nil)
	ctrl.revalidateSvc.QueueTag("models", nil)
	ctrl.revalidateSvc.QueueTag("work", nil)
	ctrl.revalidateSvc.QueueTag("publications", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Revision "+req.Decision, rev)
}
