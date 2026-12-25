package admin

import (
	"fmt"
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
)

type PublicationController struct {
	db            *gorm.DB
	slugService   *services.SlugService
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
	outboxService *services.EmailOutboxService
}

func NewPublicationController(db *gorm.DB, slugSvc *services.SlugService, revSvc *services.RevalidateService, auditSvc *services.AuditService, outboxSvc *services.EmailOutboxService) *PublicationController {
	return &PublicationController{db: db, slugService: slugSvc, revalidateSvc: revSvc, auditService: auditSvc, outboxService: outboxSvc}
}

func (ctrl *PublicationController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 20)
	q := ctrl.db.Model(&models.Publication{}).
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").
		Preload("Tags")

	if pubType := c.Query("type"); pubType == models.PublicationTypeResearch || pubType == models.PublicationTypeNewsroom {
		q = q.Where("type = ?", pubType)
	}
	if status := c.Query("status"); status != "" && status != "all" {
		q = q.Where("status = ?", status)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(title LIKE ? OR excerpt LIKE ?)", term, term)
	}
	var total int64
	q.Count(&total)
	var items []models.Publication
	if err := q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load publications")
		return
	}
	helpers.RespondPaginated(c, "Get publications success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *PublicationController) Store(c *gin.Context) {
	var req structs.CreatePublicationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if (req.PaperURL != "" && !helpers.ValidateSafeURL(req.PaperURL, false, false)) ||
		(req.CodeURL != "" && !helpers.ValidateSafeURL(req.CodeURL, false, false)) {
		helpers.RespondError(c, http.StatusBadRequest, "External URLs must use http:// or https://")
		return
	}
	slug, err := ctrl.slugService.GenerateUniqueSlug("publications", req.Title, nil)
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
	cleanContent := helpers.SanitizeHTML(req.Content)
	item := models.Publication{
		Type:           req.Type,
		Slug:           slug,
		Title:          helpers.StripCRLF(req.Title),
		Excerpt:        strings.TrimSpace(req.Excerpt),
		Content:        cleanContent,
		CoverMediaID:   req.CoverMediaID,
		CategoryID:     req.CategoryID,
		ReadingMinutes: helpers.ComputeReadingMinutes(cleanContent),
		PaperURL:       strings.TrimSpace(req.PaperURL),
		CodeURL:        strings.TrimSpace(req.CodeURL),
		BibTeX:         req.BibTeX,
		IsFeatured:     req.IsFeatured,
		Status:             status,
		ScheduledPublishAt: parseOptDateTime(req.ScheduledPublishAt),
		CreatedBy:          actorID,
		PublishedAt:    pubAt,
	}

	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&item).Error; err != nil {
			return err
		}
		for i, ct := range req.Contributors {
			if err := tx.Create(&models.PublicationContributor{PublicationID: item.ID, MemberID: ct.MemberID, RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i}).Error; err != nil {
				return err
			}
		}
		for _, tid := range req.TagIDs {
			if err := tx.Create(&models.PublicationTag{PublicationID: item.ID, TagID: tid}).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create publication")
		return
	}

	ctrl.auditService.LogContext(c, item.Type, "create", "publication", &item.ID, "Created "+item.Title, nil)
	ctrl.revalidateSvc.QueueTag("publications", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusCreated, "Publication created", item)
}

func (ctrl *PublicationController) Show(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid publication ID")
		return
	}
	var item models.Publication
	if err := ctrl.db.Preload("CoverMedia").Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").Preload("Tags").First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Publication not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get publication success", item)
}

func (ctrl *PublicationController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid publication ID")
		return
	}
	var item models.Publication
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Publication not found")
		return
	}
	var req structs.UpdatePublicationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	prevStatus := item.Status
	actorID, _ := helpers.GetUserID(c)
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if req.Title != nil && *req.Title != "" && *req.Title != item.Title {
			if slug, serr := ctrl.slugService.GenerateUniqueSlug("publications", *req.Title, &item.ID); serr == nil {
				item.Slug = slug
			}
			item.Title = helpers.StripCRLF(*req.Title)
		}
		if req.Excerpt != nil {
			item.Excerpt = strings.TrimSpace(*req.Excerpt)
		}
		if req.Content != nil {
			item.Content = helpers.SanitizeHTML(*req.Content)
			item.ReadingMinutes = helpers.ComputeReadingMinutes(item.Content)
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
		if req.PaperURL != nil {
			if *req.PaperURL != "" && !helpers.ValidateSafeURL(*req.PaperURL, false, false) {
				return fmt.Errorf("invalid paper URL scheme")
			}
			item.PaperURL = strings.TrimSpace(*req.PaperURL)
		}
		if req.CodeURL != nil {
			if *req.CodeURL != "" && !helpers.ValidateSafeURL(*req.CodeURL, false, false) {
				return fmt.Errorf("invalid code URL scheme")
			}
			item.CodeURL = strings.TrimSpace(*req.CodeURL)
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
		if req.ScheduledPublishAt != nil {
			item.ScheduledPublishAt = parseOptDateTime(req.ScheduledPublishAt)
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
			if err := tx.Where("publication_id = ?", item.ID).Delete(&models.PublicationContributor{}).Error; err != nil {
				return err
			}
			for i, ct := range *req.Contributors {
				if err := tx.Create(&models.PublicationContributor{PublicationID: item.ID, MemberID: ct.MemberID, RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i}).Error; err != nil {
					return err
				}
			}
		}
		if req.TagIDs != nil {
			if err := tx.Where("publication_id = ?", item.ID).Delete(&models.PublicationTag{}).Error; err != nil {
				return err
			}
			for _, tid := range *req.TagIDs {
				if err := tx.Create(&models.PublicationTag{PublicationID: item.ID, TagID: tid}).Error; err != nil {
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
		sendContentReviewEmail(ctrl.db, ctrl.outboxService, item.CreatedBy, item.Type, item.ID, item.Title, item.Status, item.ReviewNote, "/"+item.Type+"/"+item.Slug, "/portal/content")
	}

	ctrl.auditService.LogContext(c, item.Type, "update", "publication", &item.ID, "Updated "+item.Title, nil)
	ctrl.revalidateSvc.QueueTag("publications", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Publication updated", item)
}

func (ctrl *PublicationController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid publication ID")
		return
	}
	var item models.Publication
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Publication not found")
		return
	}
	if err := ctrl.db.Delete(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete publication")
		return
	}
	ctrl.auditService.LogContext(c, item.Type, "delete", "publication", &item.ID, "Deleted "+item.Title, nil)
	ctrl.revalidateSvc.QueueTag("publications", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Publication deleted", nil)
}
