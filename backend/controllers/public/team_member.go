package public

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type TeamMemberController struct {
	db *gorm.DB
}

func NewTeamMemberController(db *gorm.DB) *TeamMemberController {
	return &TeamMemberController{db: db}
}

func (ctrl *TeamMemberController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 24)
	q := ctrl.db.Model(&models.TeamMember{}).
		Preload("AvatarMedia").
		Preload("Links", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Joins("JOIN users u ON u.id = team_members.user_id AND u.is_active = ? AND u.deleted_at IS NULL", true).
		Where("team_members.is_published = ?", true)

	if c.Query("featured") == "true" {
		q = q.Where("team_members.is_featured = ?", true)
	}
	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Where("(team_members.name LIKE ? OR team_members.role_title LIKE ? OR team_members.focus_area LIKE ? OR CAST(team_members.skills_json AS CHAR) LIKE ?)", term, term, term, term)
	}

	var total int64
	q.Count(&total)
	var items []models.TeamMember
	if err := q.Order("team_members.sort_order ASC, team_members.id ASC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load team members")
		return
	}
	for i := range items {
		items[i].User = nil
	}
	helpers.RespondPaginated(c, "Get team members success", helpers.BuildPaginated(page, perPage, total, items))
}

func (ctrl *TeamMemberController) Show(c *gin.Context) {
	slug := c.Param("slug")
	var member models.TeamMember
	if err := ctrl.db.
		Preload("AvatarMedia").
		Preload("Experiences", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC, start_date DESC") }).
		Preload("Educations", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC, start_year DESC") }).
		Preload("Certificates", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Certificates.Media", "visibility = ?", models.MediaVisibilityPublic).
		Preload("Links", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Joins("JOIN users u ON u.id = team_members.user_id AND u.is_active = ? AND u.deleted_at IS NULL", true).
		Where("team_members.slug = ? AND team_members.is_published = ?", slug, true).
		First(&member).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Team member not found")
		return
	}
	if member.IsCVPublic && member.CVMediaID != nil {
		var cv models.Media
		if err := ctrl.db.Where("id = ? AND visibility = ?", *member.CVMediaID, models.MediaVisibilityPublic).First(&cv).Error; err == nil {
			member.CVMedia = &cv
		}
	}
	member.User = nil

	// Automatically load all Models, Applied Work, and Publications linked to this member
	var aiModels []models.AIModel
	ctrl.db.Preload("CoverMedia").Preload("Category").
		Joins("JOIN ai_model_contributors amc ON amc.model_id = ai_models.id AND amc.member_id = ?", member.ID).
		Where("ai_models.status = ?", "published").
		Order("ai_models.published_at DESC").Find(&aiModels)

	var projects []models.WorkProject
	ctrl.db.Preload("CoverMedia").Preload("Category").
		Joins("JOIN work_project_contributors wpc ON wpc.project_id = work_projects.id AND wpc.member_id = ?", member.ID).
		Where("work_projects.status = ?", "published").
		Order("work_projects.published_at DESC").Find(&projects)

	var pubs []models.Publication
	ctrl.db.Preload("CoverMedia").Preload("Category").
		Joins("JOIN publication_contributors pc ON pc.publication_id = publications.id AND pc.member_id = ?", member.ID).
		Where("publications.status = ?", "published").
		Order("publications.published_at DESC").Find(&pubs)

	helpers.RespondSuccess(c, http.StatusOK, "Get team member success", gin.H{
		"member":       member,
		"models":       aiModels,
		"work":         projects,
		"publications": pubs,
	})
}
