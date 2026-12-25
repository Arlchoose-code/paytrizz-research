package admin

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type AIModelController struct {
	db            *gorm.DB
	slugService   *services.SlugService
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
	outboxService *services.EmailOutboxService
}

func NewAIModelController(db *gorm.DB, slugSvc *services.SlugService, revSvc *services.RevalidateService, auditSvc *services.AuditService, outboxSvc *services.EmailOutboxService) *AIModelController {
	return &AIModelController{db: db, slugService: slugSvc, revalidateSvc: revSvc, auditService: auditSvc, outboxService: outboxSvc}
}

func (ctrl *AIModelController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 20)
	q := ctrl.db.Model(&models.AIModel{}).
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").
		Preload("Tags")

	if status := c.Query("status"); status != "" && status != "all" {
		q = q.Where("status = ?", status)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(name LIKE ? OR summary LIKE ?)", term, term)
	}
	var total int64
	q.Count(&total)
	var items []models.AIModel
	if err := q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load models")
		return
	}
	helpers.RespondPaginated(c, "Get models success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *AIModelController) Store(c *gin.Context) {
	var req structs.CreateAIModelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	for _, u := range []string{req.HFURL, req.GitHubURL, req.DemoURL, req.PaperURL} {
		if u != "" && !helpers.ValidateSafeURL(u, false, false) {
			helpers.RespondError(c, http.StatusBadRequest, "External URLs must use http:// or https://")
			return
		}
	}
	slug, err := ctrl.slugService.GenerateUniqueSlug("ai_models", req.Name, nil)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate slug")
		return
	}
	actorID, _ := helpers.GetUserID(c)
	status := req.Status
	if status == "" {
		status = "draft"
	}
	var pubAt *time.Time
	if status == "published" {
		now := time.Now()
		pubAt = &now
	}

	item := models.AIModel{
		Slug:           slug,
		Name:           helpers.StripCRLF(req.Name),
		Version:        helpers.StripCRLF(req.Version),
		Summary:        strings.TrimSpace(req.Summary),
		Content:        helpers.SanitizeHTML(req.Content),
		CoverMediaID:   req.CoverMediaID,
		CategoryID:     req.CategoryID,
		ParamsLabel:    helpers.StripCRLF(req.ParamsLabel),
		SizeLabel:      helpers.StripCRLF(req.SizeLabel),
		ContextLabel:   helpers.StripCRLF(req.ContextLabel),
		License:        helpers.StripCRLF(req.License),
		ReleaseDate:        parseOptDate(req.ReleaseDate),
		ScheduledPublishAt: parseOptDateTime(req.ScheduledPublishAt),
		SpecsJSON:          req.SpecsJSON,
		BenchmarksJSON: req.BenchmarksJSON,
		InstallSnippet: req.InstallSnippet,
		HFURL:          strings.TrimSpace(req.HFURL),
		GitHubURL:      strings.TrimSpace(req.GitHubURL),
		DemoURL:        strings.TrimSpace(req.DemoURL),
		PaperURL:       strings.TrimSpace(req.PaperURL),
		BibTeX:         req.BibTeX,
		IsFeatured:     req.IsFeatured,
		Status:         status,
		CreatedBy:      actorID,
		PublishedAt:    pubAt,
	}

	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&item).Error; err != nil {
			return err
		}
		for i, ct := range req.Contributors {
			order := ct.SortOrder
			if order == 0 {
				order = i
			}
			if err := tx.Create(&models.AIModelContributor{ModelID: item.ID, MemberID: ct.MemberID, RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: order}).Error; err != nil {
				return err
			}
		}
		for _, tid := range req.TagIDs {
			if err := tx.Create(&models.AIModelTag{ModelID: item.ID, TagID: tid}).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create model")
		return
	}

	ctrl.auditService.LogContext(c, "models", "create", "ai_model", &item.ID, "Created model "+item.Name, nil)
	ctrl.revalidateSvc.QueueTag("models", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusCreated, "Model created", item)
}

func (ctrl *AIModelController) Show(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid model ID")
		return
	}
	var item models.AIModel
	if err := ctrl.db.Preload("CoverMedia").Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").Preload("Tags").First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Model not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get model success", item)
}

func (ctrl *AIModelController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid model ID")
		return
	}
	var item models.AIModel
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Model not found")
		return
	}
	var req structs.UpdateAIModelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	prevStatus := item.Status
	actorID, _ := helpers.GetUserID(c)
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if req.Name != nil && *req.Name != "" && *req.Name != item.Name {
			if slug, serr := ctrl.slugService.GenerateUniqueSlug("ai_models", *req.Name, &item.ID); serr == nil {
				item.Slug = slug
			}
			item.Name = helpers.StripCRLF(*req.Name)
		}
		if req.Version != nil {
			item.Version = helpers.StripCRLF(*req.Version)
		}
		if req.Summary != nil {
			item.Summary = strings.TrimSpace(*req.Summary)
		}
		if req.Content != nil {
			item.Content = helpers.SanitizeHTML(*req.Content)
		}
		if req.ClearCover {
			item.CoverMediaID = nil
		} else if req.CoverMediaID != nil {
			item.CoverMediaID = req.CoverMediaID
		}
		if req.CategoryID != nil {
			if *req.CategoryID == 0 {
				item.CategoryID = nil
			} else {
				item.CategoryID = req.CategoryID
			}
		}
		if req.ParamsLabel != nil {
			item.ParamsLabel = helpers.StripCRLF(*req.ParamsLabel)
		}
		if req.SizeLabel != nil {
			item.SizeLabel = helpers.StripCRLF(*req.SizeLabel)
		}
		if req.ContextLabel != nil {
			item.ContextLabel = helpers.StripCRLF(*req.ContextLabel)
		}
		if req.License != nil {
			item.License = helpers.StripCRLF(*req.License)
		}
		if req.ReleaseDate != nil {
			item.ReleaseDate = parseOptDate(req.ReleaseDate)
		}
		if req.ScheduledPublishAt != nil {
			item.ScheduledPublishAt = parseOptDateTime(req.ScheduledPublishAt)
		}
		if req.SpecsJSON != nil {
			item.SpecsJSON = *req.SpecsJSON
		}
		if req.BenchmarksJSON != nil {
			item.BenchmarksJSON = *req.BenchmarksJSON
		}
		if req.InstallSnippet != nil {
			item.InstallSnippet = *req.InstallSnippet
		}
		for _, pair := range []struct {
			src *string
			dst *string
		}{
			{req.HFURL, &item.HFURL},
			{req.GitHubURL, &item.GitHubURL},
			{req.DemoURL, &item.DemoURL},
			{req.PaperURL, &item.PaperURL},
		} {
			if pair.src != nil {
				if *pair.src != "" && !helpers.ValidateSafeURL(*pair.src, false, false) {
					return fmt.Errorf("invalid URL scheme")
				}
				*pair.dst = strings.TrimSpace(*pair.src)
			}
		}
		if req.BibTeX != nil {
			item.BibTeX = *req.BibTeX
		}
		if req.IsFeatured != nil {
			item.IsFeatured = *req.IsFeatured
		}
		if req.ReviewNote != nil {
			item.ReviewNote = strings.TrimSpace(*req.ReviewNote)
		}
		if req.Status != nil {
			item.Status = *req.Status
			if *req.Status == "published" && item.PublishedAt == nil {
				now := time.Now()
				item.PublishedAt = &now
			}
			if prevStatus == "pending" && (*req.Status == "published" || *req.Status == "rejected") {
				now := time.Now()
				item.ReviewedBy = &actorID
				item.ReviewedAt = &now
			}
		}
		if err := tx.Save(&item).Error; err != nil {
			return err
		}
		if req.Contributors != nil {
			if err := tx.Where("model_id = ?", item.ID).Delete(&models.AIModelContributor{}).Error; err != nil {
				return err
			}
			for i, ct := range *req.Contributors {
				if err := tx.Create(&models.AIModelContributor{ModelID: item.ID, MemberID: ct.MemberID, RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i}).Error; err != nil {
					return err
				}
			}
		}
		if req.TagIDs != nil {
			if err := tx.Where("model_id = ?", item.ID).Delete(&models.AIModelTag{}).Error; err != nil {
				return err
			}
			for _, tid := range *req.TagIDs {
				if err := tx.Create(&models.AIModelTag{ModelID: item.ID, TagID: tid}).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	if prevStatus == "pending" && (item.Status == "published" || item.Status == "rejected") {
		sendContentReviewEmail(ctrl.db, ctrl.outboxService, item.CreatedBy, "model", item.ID, item.Name, item.Status, item.ReviewNote, "/models/"+item.Slug, "/portal/content")
	}

	ctrl.auditService.LogContext(c, "models", "update", "ai_model", &item.ID, "Updated model "+item.Name, nil)
	ctrl.revalidateSvc.QueueTag("models", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Model updated", item)
}

func (ctrl *AIModelController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid model ID")
		return
	}
	var item models.AIModel
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Model not found")
		return
	}
	if err := ctrl.db.Delete(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete model")
		return
	}
	ctrl.auditService.LogContext(c, "models", "delete", "ai_model", &item.ID, "Deleted model "+item.Name, nil)
	ctrl.revalidateSvc.QueueTag("models", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Model deleted", nil)
}

func parseOptDateTime(raw *string) *time.Time {
	if raw == nil || strings.TrimSpace(*raw) == "" {
		return nil
	}
	s := strings.TrimSpace(*raw)
	for _, layout := range []string{time.RFC3339, "2006-01-02T15:04:05", "2006-01-02T15:04", "2006-01-02 15:04:05"} {
		if t, err := time.ParseInLocation(layout, s, time.Local); err == nil {
			return &t
		}
	}
	return nil
}

func sendContentReviewEmail(db *gorm.DB, outbox *services.EmailOutboxService, authorID uint64, entityType string, entityID uint64, title, status, reviewNote, publicPath, portalPath string) {
	notifTitle := "Published: " + title
	notifBody := "Your " + entityType + " has been approved and is now live."
	notifLink := portalPath
	if status == "rejected" {
		notifTitle = "Revision requested: " + title
		notifBody = reviewNote
		if notifBody == "" {
			notifBody = "Your " + entityType + " requires updates before publishing."
		}
	}
	services.NewNotificationService(db).NotifyUser(authorID, "content_"+status, notifTitle, notifBody, notifLink)

	if outbox == nil {
		return
	}
	var author models.User
	if err := db.First(&author, authorID).Error; err != nil || author.Role != models.RoleMember {
		return
	}
	base := "http://localhost:3000"
	if config.AppConfig != nil && config.AppConfig.FrontendURL != "" {
		base = strings.TrimRight(config.AppConfig.FrontendURL, "/")
	}
	tmplKey := "content_approved"
	if status == "rejected" {
		tmplKey = "content_rejected"
	}
	_, _ = outbox.SendTemplated(tmplKey, author.Email, &author.Name, map[string]string{
		"name":        author.Name,
		"entity_type": entityType,
		"title":       title,
		"review_note": reviewNote,
		"public_url":  base + publicPath,
		"edit_url":    base + portalPath,
	}, nil, &entityType, &entityID)
}
