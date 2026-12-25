package portal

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

// ContentController handles unified member portal CRUD for models, work, research, and newsroom.
// Enforces STRICT moderation (members can ONLY set draft or pending - zero self-publish bypass!)
// and STRICT ownership (only owner can edit/delete; linked contributors can only view or submit revisions!).
type ContentController struct {
	db            *gorm.DB
	slugService   *services.SlugService
	outboxService *services.EmailOutboxService
	auditService  *services.AuditService
}

func NewContentController(db *gorm.DB, slugSvc *services.SlugService, outbox *services.EmailOutboxService, auditSvc *services.AuditService) *ContentController {
	return &ContentController{db: db, slugService: slugSvc, outboxService: outbox, auditService: auditSvc}
}

func (ctrl *ContentController) memberIDForUser(uid uint64) uint64 {
	var tm models.TeamMember
	ctrl.db.Select("id").Where("user_id = ?", uid).First(&tm)
	return tm.ID
}

func (ctrl *ContentController) verifyCoverMedia(tx *gorm.DB, mediaID *uint64, uid uint64, isAdmin bool, currentID *uint64) error {
	if mediaID == nil || *mediaID == 0 || (currentID != nil && *currentID == *mediaID) {
		return nil
	}
	var m models.Media
	if err := tx.First(&m, *mediaID).Error; err != nil {
		return fmt.Errorf("media not found")
	}
	if !isAdmin && m.Visibility != "public" && (m.UploadedByID == nil || *m.UploadedByID != uid) {
		return fmt.Errorf("unauthorized media reference")
	}
	return nil
}

func parseOptionalDate(raw *string) *time.Time {
	if raw == nil || strings.TrimSpace(*raw) == "" {
		return nil
	}
	s := strings.TrimSpace(*raw)
	if len(s) >= 10 {
		s = s[:10]
	}
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		return nil
	}
	return &t
}

func validateOptionalURLs(urls ...string) bool {
	for _, u := range urls {
		if strings.TrimSpace(u) != "" && !helpers.ValidateSafeURL(u, false, false) {
			return false
		}
	}
	return true
}

func (ctrl *ContentController) notifyAdminSubmitted(uid uint64, entityType string, entityID uint64, title string) {
	var author models.User
	if err := ctrl.db.First(&author, uid).Error; err != nil {
		return
	}
	services.NewNotificationService(ctrl.db).NotifyAdmins(
		"submission",
		"New "+entityType+" pending review",
		author.Name+" submitted: "+title,
		"/admin/approvals?status=pending",
	)
	var admin models.User
	if err := ctrl.db.Where("role = ? AND is_active = ?", models.RoleAdmin, true).First(&admin).Error; err != nil {
		return
	}
	base := "http://localhost:3000"
	if config.AppConfig != nil && config.AppConfig.FrontendURL != "" {
		base = strings.TrimRight(config.AppConfig.FrontendURL, "/")
	}
	approvalsURL := fmt.Sprintf("%s/admin/approvals?status=pending", base)
	_, _ = ctrl.outboxService.SendTemplated("content_submitted_admin_notification", admin.Email, &admin.Name, map[string]string{
		"entity_type":   entityType,
		"author_name":   author.Name,
		"title":         title,
		"approvals_url": approvalsURL,
	}, nil, &entityType, &entityID)
}

func allowedMemberStatus(requested string) string {
	if requested == "pending" {
		return "pending"
	}
	return "draft"
}

// --- Models ---
func (ctrl *ContentController) IndexModels(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	mid := ctrl.memberIDForUser(uid)
	var items []models.AIModel
	ctrl.db.Preload("CoverMedia").Preload("Category").Preload("Tags").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").
		Joins("LEFT JOIN ai_model_contributors amc ON amc.model_id = ai_models.id").
		Where("ai_models.created_by = ? OR amc.member_id = ?", uid, mid).
		Group("ai_models.id").Order("ai_models.id DESC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "My models", items)
}

func (ctrl *ContentController) StoreModel(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	mid := ctrl.memberIDForUser(uid)
	var req structs.CreateAIModelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if !validateOptionalURLs(req.HFURL, req.GitHubURL, req.DemoURL, req.PaperURL) {
		helpers.RespondError(c, http.StatusBadRequest, "Model URLs must use http:// or https://")
		return
	}
	slug, err := ctrl.slugService.GenerateUniqueSlug("ai_models", req.Name, nil)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate slug")
		return
	}
	status := allowedMemberStatus(req.Status)
	item := models.AIModel{
		Slug: slug, Name: helpers.StripCRLF(req.Name), Version: helpers.StripCRLF(req.Version),
		Summary: strings.TrimSpace(req.Summary), Content: helpers.SanitizeHTML(req.Content),
		CoverMediaID: req.CoverMediaID, CategoryID: req.CategoryID,
		ParamsLabel: helpers.StripCRLF(req.ParamsLabel), SizeLabel: helpers.StripCRLF(req.SizeLabel),
		ContextLabel: helpers.StripCRLF(req.ContextLabel), License: helpers.StripCRLF(req.License),
		ReleaseDate: parseOptionalDate(req.ReleaseDate),
		SpecsJSON: req.SpecsJSON, BenchmarksJSON: req.BenchmarksJSON, InstallSnippet: req.InstallSnippet,
		HFURL: strings.TrimSpace(req.HFURL), GitHubURL: strings.TrimSpace(req.GitHubURL),
		DemoURL: strings.TrimSpace(req.DemoURL), PaperURL: strings.TrimSpace(req.PaperURL),
		BibTeX: req.BibTeX, Status: status, CreatedBy: uid,
	}
	if err := ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := ctrl.verifyCoverMedia(tx, req.CoverMediaID, uid, isAdmin, nil); err != nil {
			return err
		}
		if err := tx.Create(&item).Error; err != nil {
			return err
		}
		if len(req.Contributors) > 0 {
			hasSelf := false
			for i, ct := range req.Contributors {
				if ct.MemberID == mid {
					hasSelf = true
				}
				if err := tx.Create(&models.AIModelContributor{
					ModelID: item.ID, MemberID: ct.MemberID,
					RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i,
				}).Error; err != nil {
					return err
				}
			}
			if !hasSelf && mid > 0 {
				_ = tx.Create(&models.AIModelContributor{ModelID: item.ID, MemberID: mid, RoleLabel: "Author", SortOrder: len(req.Contributors)}).Error
			}
		} else if mid > 0 {
			_ = tx.Create(&models.AIModelContributor{ModelID: item.ID, MemberID: mid, RoleLabel: "Author", SortOrder: 0}).Error
		}
		for _, tid := range req.TagIDs {
			_ = tx.Create(&models.AIModelTag{ModelID: item.ID, TagID: tid}).Error
		}
		return nil
	}); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	if status == "pending" {
		ctrl.notifyAdminSubmitted(uid, "model", item.ID, item.Name)
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Model saved", item)
}

func (ctrl *ContentController) UpdateModel(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var item models.AIModel
	if err := ctrl.db.Where("id = ? AND created_by = ?", id, uid).First(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusForbidden, "Only the owner can edit this model directly; submit a revision instead")
		return
	}
	if item.Status == "published" {
		helpers.RespondError(c, http.StatusForbidden, "Published models require a revision request for updates")
		return
	}
	var req structs.UpdateAIModelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	prev := item.Status
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if req.ClearCover {
			item.CoverMediaID = nil
		} else if req.CoverMediaID != nil {
			if err := ctrl.verifyCoverMedia(tx, req.CoverMediaID, uid, isAdmin, item.CoverMediaID); err != nil {
				return err
			}
			item.CoverMediaID = req.CoverMediaID
		}
		if req.Name != nil {
			item.Name = helpers.StripCRLF(*req.Name)
		}
		if req.Version != nil {
			item.Version = helpers.StripCRLF(*req.Version)
		}
		if req.CategoryID != nil {
			if *req.CategoryID == 0 {
				item.CategoryID = nil
			} else {
				item.CategoryID = req.CategoryID
			}
		}
		if req.Summary != nil {
			item.Summary = strings.TrimSpace(*req.Summary)
		}
		if req.Content != nil {
			item.Content = helpers.SanitizeHTML(*req.Content)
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
			item.ReleaseDate = parseOptionalDate(req.ReleaseDate)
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
		if req.HFURL != nil {
			if !validateOptionalURLs(*req.HFURL) {
				return fmt.Errorf("invalid Hugging Face URL")
			}
			item.HFURL = strings.TrimSpace(*req.HFURL)
		}
		if req.GitHubURL != nil {
			if !validateOptionalURLs(*req.GitHubURL) {
				return fmt.Errorf("invalid GitHub URL")
			}
			item.GitHubURL = strings.TrimSpace(*req.GitHubURL)
		}
		if req.DemoURL != nil {
			if !validateOptionalURLs(*req.DemoURL) {
				return fmt.Errorf("invalid Demo URL")
			}
			item.DemoURL = strings.TrimSpace(*req.DemoURL)
		}
		if req.PaperURL != nil {
			if !validateOptionalURLs(*req.PaperURL) {
				return fmt.Errorf("invalid Paper URL")
			}
			item.PaperURL = strings.TrimSpace(*req.PaperURL)
		}
		if req.BibTeX != nil {
			item.BibTeX = *req.BibTeX
		}
		if req.Status != nil {
			item.Status = allowedMemberStatus(*req.Status)
			if item.Status == "pending" || item.Status == "draft" {
				item.ReviewNote = ""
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
				if err := tx.Create(&models.AIModelContributor{
					ModelID: item.ID, MemberID: ct.MemberID,
					RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i,
				}).Error; err != nil {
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
	if prev != "pending" && item.Status == "pending" {
		ctrl.notifyAdminSubmitted(uid, "model", item.ID, item.Name)
	}
	helpers.RespondSuccess(c, http.StatusOK, "Model updated", item)
}

func (ctrl *ContentController) DestroyModel(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	res := ctrl.db.Where("id = ? AND created_by = ? AND status IN ?", id, uid, []string{"draft", "rejected"}).Delete(&models.AIModel{})
	if res.Error != nil || res.RowsAffected == 0 {
		helpers.RespondError(c, http.StatusForbidden, "You can only delete your own draft or rejected models")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Model deleted", nil)
}

// --- Applied Work Projects ---
func (ctrl *ContentController) IndexWork(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	mid := ctrl.memberIDForUser(uid)
	var items []models.WorkProject
	ctrl.db.Preload("CoverMedia").Preload("Category").Preload("Tags").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").
		Preload("Images", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Images.Media").
		Joins("LEFT JOIN work_project_contributors wpc ON wpc.project_id = work_projects.id").
		Where("work_projects.created_by = ? OR wpc.member_id = ?", uid, mid).
		Group("work_projects.id").Order("work_projects.id DESC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "My work projects", items)
}

func (ctrl *ContentController) StoreWork(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	mid := ctrl.memberIDForUser(uid)
	var req structs.CreateWorkProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if !validateOptionalURLs(req.ProjectURL, req.RepoURL) {
		helpers.RespondError(c, http.StatusBadRequest, "Project URLs must use http:// or https://")
		return
	}
	slug, err := ctrl.slugService.GenerateUniqueSlug("work_projects", req.Title, nil)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate slug")
		return
	}
	status := allowedMemberStatus(req.Status)
	item := models.WorkProject{
		Slug: slug, Title: helpers.StripCRLF(req.Title), Excerpt: strings.TrimSpace(req.Excerpt),
		Content: helpers.SanitizeHTML(req.Content), CoverMediaID: req.CoverMediaID, CategoryID: req.CategoryID,
		ClientName: helpers.StripCRLF(req.ClientName), ProjectURL: strings.TrimSpace(req.ProjectURL),
		RepoURL: strings.TrimSpace(req.RepoURL), StartedAt: parseOptionalDate(req.StartedAt),
		CompletedAt: parseOptionalDate(req.CompletedAt), IsCaseStudy: req.IsCaseStudy,
		Challenge: strings.TrimSpace(req.Challenge), Solution: strings.TrimSpace(req.Solution),
		Result: strings.TrimSpace(req.Result), Status: status, CreatedBy: uid,
	}
	if err := ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := ctrl.verifyCoverMedia(tx, req.CoverMediaID, uid, isAdmin, nil); err != nil {
			return err
		}
		if err := tx.Create(&item).Error; err != nil {
			return err
		}
		if len(req.Contributors) > 0 {
			hasSelf := false
			for i, ct := range req.Contributors {
				if ct.MemberID == mid {
					hasSelf = true
				}
				if err := tx.Create(&models.WorkProjectContributor{
					ProjectID: item.ID, MemberID: ct.MemberID,
					RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i,
				}).Error; err != nil {
					return err
				}
			}
			if !hasSelf && mid > 0 {
				_ = tx.Create(&models.WorkProjectContributor{ProjectID: item.ID, MemberID: mid, RoleLabel: "Contributor", SortOrder: len(req.Contributors)}).Error
			}
		} else if mid > 0 {
			_ = tx.Create(&models.WorkProjectContributor{ProjectID: item.ID, MemberID: mid, RoleLabel: "Contributor", SortOrder: 0}).Error
		}
		for i, img := range req.Images {
			imgID := img.MediaID
			if err := ctrl.verifyCoverMedia(tx, &imgID, uid, isAdmin, nil); err != nil {
				return err
			}
			if err := tx.Create(&models.WorkProjectImage{
				ProjectID: item.ID, MediaID: imgID,
				Caption: helpers.StripCRLF(img.Caption), SortOrder: i,
			}).Error; err != nil {
				return err
			}
		}
		for _, tid := range req.TagIDs {
			_ = tx.Create(&models.WorkProjectTag{ProjectID: item.ID, TagID: tid}).Error
		}
		return nil
	}); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	if status == "pending" {
		ctrl.notifyAdminSubmitted(uid, "work", item.ID, item.Title)
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Project saved", item)
}

func (ctrl *ContentController) UpdateWork(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var item models.WorkProject
	if err := ctrl.db.Where("id = ? AND created_by = ?", id, uid).First(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusForbidden, "Only the owner can edit this project directly; submit a revision instead")
		return
	}
	if item.Status == "published" {
		helpers.RespondError(c, http.StatusForbidden, "Published projects require a revision request for updates")
		return
	}
	var req structs.UpdateWorkProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	prev := item.Status
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if req.ClearCover {
			item.CoverMediaID = nil
		} else if req.CoverMediaID != nil {
			if err := ctrl.verifyCoverMedia(tx, req.CoverMediaID, uid, isAdmin, item.CoverMediaID); err != nil {
				return err
			}
			item.CoverMediaID = req.CoverMediaID
		}
		if req.Title != nil {
			item.Title = helpers.StripCRLF(*req.Title)
		}
		if req.CategoryID != nil {
			if *req.CategoryID == 0 {
				item.CategoryID = nil
			} else {
				item.CategoryID = req.CategoryID
			}
		}
		if req.Excerpt != nil {
			item.Excerpt = strings.TrimSpace(*req.Excerpt)
		}
		if req.Content != nil {
			item.Content = helpers.SanitizeHTML(*req.Content)
		}
		if req.ClientName != nil {
			item.ClientName = helpers.StripCRLF(*req.ClientName)
		}
		if req.ProjectURL != nil {
			if !validateOptionalURLs(*req.ProjectURL) {
				return fmt.Errorf("invalid project URL")
			}
			item.ProjectURL = strings.TrimSpace(*req.ProjectURL)
		}
		if req.RepoURL != nil {
			if !validateOptionalURLs(*req.RepoURL) {
				return fmt.Errorf("invalid repo URL")
			}
			item.RepoURL = strings.TrimSpace(*req.RepoURL)
		}
		if req.StartedAt != nil {
			item.StartedAt = parseOptionalDate(req.StartedAt)
		}
		if req.CompletedAt != nil {
			item.CompletedAt = parseOptionalDate(req.CompletedAt)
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
		if req.Status != nil {
			item.Status = allowedMemberStatus(*req.Status)
			if item.Status == "pending" || item.Status == "draft" {
				item.ReviewNote = ""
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
				if err := tx.Create(&models.WorkProjectContributor{
					ProjectID: item.ID, MemberID: ct.MemberID,
					RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i,
				}).Error; err != nil {
					return err
				}
			}
		}
		if req.Images != nil {
			if err := tx.Where("project_id = ?", item.ID).Delete(&models.WorkProjectImage{}).Error; err != nil {
				return err
			}
			for i, img := range *req.Images {
				imgID := img.MediaID
				if err := ctrl.verifyCoverMedia(tx, &imgID, uid, isAdmin, nil); err != nil {
					return err
				}
				if err := tx.Create(&models.WorkProjectImage{
					ProjectID: item.ID, MediaID: imgID,
					Caption: helpers.StripCRLF(img.Caption), SortOrder: i,
				}).Error; err != nil {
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
	if prev != "pending" && item.Status == "pending" {
		ctrl.notifyAdminSubmitted(uid, "work", item.ID, item.Title)
	}
	helpers.RespondSuccess(c, http.StatusOK, "Project updated", item)
}

func (ctrl *ContentController) DestroyWork(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	res := ctrl.db.Where("id = ? AND created_by = ? AND status IN ?", id, uid, []string{"draft", "rejected"}).Delete(&models.WorkProject{})
	if res.Error != nil || res.RowsAffected == 0 {
		helpers.RespondError(c, http.StatusForbidden, "You can only delete your own draft or rejected projects")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Project deleted", nil)
}

// --- Publications (research / newsroom) ---
func (ctrl *ContentController) IndexPublications(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	mid := ctrl.memberIDForUser(uid)
	q := ctrl.db.Preload("CoverMedia").Preload("Category").Preload("Tags").
		Preload("Contributors", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Contributors.Member").
		Joins("LEFT JOIN publication_contributors pc ON pc.publication_id = publications.id").
		Where("publications.created_by = ? OR pc.member_id = ?", uid, mid)
	if pubType := c.Query("type"); pubType == models.PublicationTypeResearch || pubType == models.PublicationTypeNewsroom {
		q = q.Where("publications.type = ?", pubType)
	}
	var items []models.Publication
	q.Group("publications.id").Order("publications.id DESC").Find(&items)
	helpers.RespondSuccess(c, http.StatusOK, "My publications", items)
}

func (ctrl *ContentController) StorePublication(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	mid := ctrl.memberIDForUser(uid)
	var req structs.CreatePublicationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if !validateOptionalURLs(req.PaperURL, req.CodeURL) {
		helpers.RespondError(c, http.StatusBadRequest, "Publication URLs must use http:// or https://")
		return
	}
	slug, err := ctrl.slugService.GenerateUniqueSlug("publications", req.Title, nil)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate slug")
		return
	}
	status := allowedMemberStatus(req.Status)
	cleanContent := helpers.SanitizeHTML(req.Content)
	item := models.Publication{
		Type: req.Type, Slug: slug, Title: helpers.StripCRLF(req.Title), Excerpt: strings.TrimSpace(req.Excerpt),
		Content: cleanContent, CoverMediaID: req.CoverMediaID, CategoryID: req.CategoryID,
		ReadingMinutes: helpers.ComputeReadingMinutes(cleanContent), PaperURL: strings.TrimSpace(req.PaperURL),
		CodeURL: strings.TrimSpace(req.CodeURL), BibTeX: req.BibTeX, Status: status, CreatedBy: uid,
	}
	if err := ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := ctrl.verifyCoverMedia(tx, req.CoverMediaID, uid, isAdmin, nil); err != nil {
			return err
		}
		if err := tx.Create(&item).Error; err != nil {
			return err
		}
		if len(req.Contributors) > 0 {
			hasSelf := false
			for i, ct := range req.Contributors {
				if ct.MemberID == mid {
					hasSelf = true
				}
				if err := tx.Create(&models.PublicationContributor{
					PublicationID: item.ID, MemberID: ct.MemberID,
					RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i,
				}).Error; err != nil {
					return err
				}
			}
			if !hasSelf && mid > 0 {
				_ = tx.Create(&models.PublicationContributor{PublicationID: item.ID, MemberID: mid, RoleLabel: "Author", SortOrder: len(req.Contributors)}).Error
			}
		} else if mid > 0 {
			_ = tx.Create(&models.PublicationContributor{PublicationID: item.ID, MemberID: mid, RoleLabel: "Author", SortOrder: 0}).Error
		}
		for _, tid := range req.TagIDs {
			_ = tx.Create(&models.PublicationTag{PublicationID: item.ID, TagID: tid}).Error
		}
		return nil
	}); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	if status == "pending" {
		ctrl.notifyAdminSubmitted(uid, item.Type, item.ID, item.Title)
	}
	helpers.RespondSuccess(c, http.StatusCreated, "Publication saved", item)
}

func (ctrl *ContentController) UpdatePublication(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var item models.Publication
	if err := ctrl.db.Where("id = ? AND created_by = ?", id, uid).First(&item).Error; err != nil {
		helpers.RespondError(c, http.StatusForbidden, "Only the owner can edit this publication directly; submit a revision instead")
		return
	}
	if item.Status == "published" {
		helpers.RespondError(c, http.StatusForbidden, "Published items require a revision request for updates")
		return
	}
	var req structs.UpdatePublicationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	prev := item.Status
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if req.ClearCover {
			item.CoverMediaID = nil
		} else if req.CoverMediaID != nil {
			if err := ctrl.verifyCoverMedia(tx, req.CoverMediaID, uid, isAdmin, item.CoverMediaID); err != nil {
				return err
			}
			item.CoverMediaID = req.CoverMediaID
		}
		if req.Title != nil {
			item.Title = helpers.StripCRLF(*req.Title)
		}
		if req.CategoryID != nil {
			if *req.CategoryID == 0 {
				item.CategoryID = nil
			} else {
				item.CategoryID = req.CategoryID
			}
		}
		if req.Excerpt != nil {
			item.Excerpt = strings.TrimSpace(*req.Excerpt)
		}
		if req.Content != nil {
			item.Content = helpers.SanitizeHTML(*req.Content)
			item.ReadingMinutes = helpers.ComputeReadingMinutes(item.Content)
		}
		if req.PaperURL != nil {
			if !validateOptionalURLs(*req.PaperURL) {
				return fmt.Errorf("invalid paper URL")
			}
			item.PaperURL = strings.TrimSpace(*req.PaperURL)
		}
		if req.CodeURL != nil {
			if !validateOptionalURLs(*req.CodeURL) {
				return fmt.Errorf("invalid code URL")
			}
			item.CodeURL = strings.TrimSpace(*req.CodeURL)
		}
		if req.BibTeX != nil {
			item.BibTeX = *req.BibTeX
		}
		if req.Status != nil {
			item.Status = allowedMemberStatus(*req.Status)
			if item.Status == "pending" || item.Status == "draft" {
				item.ReviewNote = ""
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
				if err := tx.Create(&models.PublicationContributor{
					PublicationID: item.ID, MemberID: ct.MemberID,
					RoleLabel: helpers.StripCRLF(ct.RoleLabel), SortOrder: i,
				}).Error; err != nil {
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
	if prev != "pending" && item.Status == "pending" {
		ctrl.notifyAdminSubmitted(uid, item.Type, item.ID, item.Title)
	}
	helpers.RespondSuccess(c, http.StatusOK, "Publication updated", item)
}

func (ctrl *ContentController) DestroyPublication(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	res := ctrl.db.Where("id = ? AND created_by = ? AND status IN ?", id, uid, []string{"draft", "rejected"}).Delete(&models.Publication{})
	if res.Error != nil || res.RowsAffected == 0 {
		helpers.RespondError(c, http.StatusForbidden, "You can only delete your own draft or rejected publications")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Publication deleted", nil)
}
