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

type WorkProjectController struct {
	db            *gorm.DB
	slugService   *services.SlugService
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
	outboxService *services.EmailOutboxService
}

func NewWorkProjectController(db *gorm.DB, slugSvc *services.SlugService, revSvc *services.RevalidateService, auditSvc *services.AuditService, outboxSvc *services.EmailOutboxService) *WorkProjectController {
	return &WorkProjectController{db: db, slugService: slugSvc, revalidateSvc: revSvc, auditService: auditSvc, outboxService: outboxSvc}
}

func (ctrl *WorkProjectController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 20)
	q := ctrl.db.Model(&models.WorkProject{}).
		Preload("CoverMedia").
		Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").
		Preload("Images", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Images.Media").
		Preload("Tags")

	if status := c.Query("status"); status != "" && status != "all" {
		q = q.Where("status = ?", status)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(title LIKE ? OR excerpt LIKE ? OR client_name LIKE ?)", term, term, term)
	}
	var total int64
	q.Count(&total)
	var items []models.WorkProject
	if err := q.Order("id DESC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load work projects")
		return
	}
	helpers.RespondPaginated(c, "Get work projects success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *WorkProjectController) Store(c *gin.Context) {
	var req structs.CreateWorkProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if (req.ProjectURL != "" && !helpers.ValidateSafeURL(req.ProjectURL, false, false)) ||
		(req.RepoURL != "" && !helpers.ValidateSafeURL(req.RepoURL, false, false)) {
		helpers.RespondError(c, http.StatusBadRequest, "Project URLs must use http:// or https://")
		return
	}
	slug, err := ctrl.slugService.GenerateUniqueSlug("work_projects", req.Title, nil)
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

	item := models.WorkProject{
		Slug:         slug,
		Title:        helpers.StripCRLF(req.Title),
		Excerpt:      strings.TrimSpace(req.Excerpt),
		Content:      helpers.SanitizeHTML(req.Content),
		CoverMediaID: req.CoverMediaID,
		CategoryID:   req.CategoryID,
		ClientName:   helpers.StripCRLF(req.ClientName),
		ProjectURL:   strings.TrimSpace(req.ProjectURL),
		RepoURL:      strings.TrimSpace(req.RepoURL),
		StartedAt:    parseOptDate(req.StartedAt),
		CompletedAt:  parseOptDate(req.CompletedAt),
		IsCaseStudy:  req.IsCaseStudy,
		Challenge:    strings.TrimSpace(req.Challenge),
		Solution:     strings.TrimSpace(req.Solution),
		Result:       strings.TrimSpace(req.Result),
		IsFeatured:   req.IsFeatured,
		Status:             status,
		ScheduledPublishAt: parseOptDateTime(req.ScheduledPublishAt),
		CreatedBy:          actorID,
		PublishedAt:  pubAt,
	}

	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&item).Error; err != nil {
			return err
		}
		for i, ct := range req.Contributors {
			if err := tx.Create(&models.WorkProjectContributor{ProjectID: item.ID, MemberID: ct.MemberID, RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i}).Error; err != nil {
				return err
			}
		}
		for i, img := range req.Images {
			if err := tx.Create(&models.WorkProjectImage{ProjectID: item.ID, MediaID: img.MediaID, Caption: helpers.StripCRLF(img.Caption), SortOrder: i}).Error; err != nil {
				return err
			}
		}
		for _, tid := range req.TagIDs {
			if err := tx.Create(&models.WorkProjectTag{ProjectID: item.ID, TagID: tid}).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create work project")
		return
	}

	ctrl.auditService.LogContext(c, "work", "create", "work_project", &item.ID, "Created work project "+item.Title, nil)
	ctrl.revalidateSvc.QueueTag("work", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusCreated, "Work project created", item)
}

func (ctrl *WorkProjectController) Show(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid project ID")
		return
	}
	var item models.WorkProject
	if err := ctrl.db.Preload("CoverMedia").Preload("Category").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").
		Preload("Images", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Images.Media").Preload("Tags").First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Work project not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get work project success", item)
}

func (ctrl *WorkProjectController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid project ID")
		return
	}
	var item models.WorkProject
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Work project not found")
		return
	}
	var req structs.UpdateWorkProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	prevStatus := item.Status
	actorID, _ := helpers.GetUserID(c)
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if req.Title != nil && *req.Title != "" && *req.Title != item.Title {
			if slug, serr := ctrl.slugService.GenerateUniqueSlug("work_projects", *req.Title, &item.ID); serr == nil {
				item.Slug = slug
			}
			item.Title = helpers.StripCRLF(*req.Title)
		}
		if req.Excerpt != nil {
			item.Excerpt = strings.TrimSpace(*req.Excerpt)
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
		if req.ClientName != nil {
			item.ClientName = helpers.StripCRLF(*req.ClientName)
		}
		if req.ProjectURL != nil {
			if *req.ProjectURL != "" && !helpers.ValidateSafeURL(*req.ProjectURL, false, false) {
				return fmt.Errorf("invalid project URL scheme")
			}
			item.ProjectURL = strings.TrimSpace(*req.ProjectURL)
		}
		if req.RepoURL != nil {
			if *req.RepoURL != "" && !helpers.ValidateSafeURL(*req.RepoURL, false, false) {
				return fmt.Errorf("invalid repo URL scheme")
			}
			item.RepoURL = strings.TrimSpace(*req.RepoURL)
		}
		if req.StartedAt != nil {
			item.StartedAt = parseOptDate(req.StartedAt)
		}
		if req.CompletedAt != nil {
			item.CompletedAt = parseOptDate(req.CompletedAt)
		}
		if req.IsCaseStudy != nil {
			item.IsCaseStudy = *req.IsCaseStudy
		}
		if req.Challenge != nil {
			item.Challenge = strings.TrimSpace(*req.Challenge)
		}
		if req.Solution != nil {
			item.Solution = strings.TrimSpace(*req.Solution)
		}
		if req.Result != nil {
			item.Result = strings.TrimSpace(*req.Result)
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
			if err := tx.Where("project_id = ?", item.ID).Delete(&models.WorkProjectContributor{}).Error; err != nil {
				return err
			}
			for i, ct := range *req.Contributors {
				if err := tx.Create(&models.WorkProjectContributor{ProjectID: item.ID, MemberID: ct.MemberID, RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i}).Error; err != nil {
					return err
				}
			}
		}
		if req.Images != nil {
			if err := tx.Where("project_id = ?", item.ID).Delete(&models.WorkProjectImage{}).Error; err != nil {
				return err
			}
			for i, img := range *req.Images {
				if err := tx.Create(&models.WorkProjectImage{ProjectID: item.ID, MediaID: img.MediaID, Caption: helpers.StripCRLF(img.Caption), SortOrder: i}).Error; err != nil {
					return err
				}
			}
		}
		if req.TagIDs != nil {
			if err := tx.Where("project_id = ?", item.ID).Delete(&models.WorkProjectTag{}).Error; err != nil {
				return err
			}
			for _, tid := range *req.TagIDs {
				if err := tx.Create(&models.WorkProjectTag{ProjectID: item.ID, TagID: tid}).Error; err != nil {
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
		sendContentReviewEmail(ctrl.db, ctrl.outboxService, item.CreatedBy, "work", item.ID, item.Title, item.Status, item.ReviewNote, "/work/"+item.Slug, "/portal/content")
	}

	ctrl.auditService.LogContext(c, "work", "update", "work_project", &item.ID, "Updated work project "+item.Title, nil)
	ctrl.revalidateSvc.QueueTag("work", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Work project updated", item)
}

func (ctrl *WorkProjectController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid project ID")
		return
	}
	var item models.WorkProject
	if err := ctrl.db.First(&item, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Work project not found")
		return
	}
	if err := ctrl.db.Delete(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete work project")
		return
	}
	ctrl.auditService.LogContext(c, "work", "delete", "work_project", &item.ID, "Deleted work project "+item.Title, nil)
	ctrl.revalidateSvc.QueueTag("work", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Work project deleted", nil)
}
