package portal

import (
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type DashboardController struct {
	db *gorm.DB
}

func NewDashboardController(db *gorm.DB) *DashboardController {
	return &DashboardController{db: db}
}

func (ctrl *DashboardController) Index(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	var member models.TeamMember
	hasProfile := ctrl.db.Preload("Experiences").Preload("Educations").Preload("Links").Where("user_id = ?", uid).First(&member).Error == nil

	var modelsCount, workCount, researchCount, newsroomCount, pendingRevs, unreadMail int64
	if hasProfile {
		ctrl.db.Model(&models.AIModel{}).
			Joins("LEFT JOIN ai_model_contributors amc ON amc.model_id = ai_models.id").
			Where("ai_models.created_by = ? OR amc.member_id = ?", uid, member.ID).
			Distinct("ai_models.id").Count(&modelsCount)

		ctrl.db.Model(&models.WorkProject{}).
			Joins("LEFT JOIN work_project_contributors wpc ON wpc.project_id = work_projects.id").
			Where("work_projects.created_by = ? OR wpc.member_id = ?", uid, member.ID).
			Distinct("work_projects.id").Count(&workCount)

		ctrl.db.Model(&models.Publication{}).
			Joins("LEFT JOIN publication_contributors pc ON pc.publication_id = publications.id").
			Where("publications.type = ? AND (publications.created_by = ? OR pc.member_id = ?)", models.PublicationTypeResearch, uid, member.ID).
			Distinct("publications.id").Count(&researchCount)

		ctrl.db.Model(&models.Publication{}).
			Joins("LEFT JOIN publication_contributors pc ON pc.publication_id = publications.id").
			Where("publications.type = ? AND (publications.created_by = ? OR pc.member_id = ?)", models.PublicationTypeNewsroom, uid, member.ID).
			Distinct("publications.id").Count(&newsroomCount)
	}

	ctrl.db.Model(&models.ContentRevision{}).Where("submitted_by = ? AND status = ?", uid, "pending").Count(&pendingRevs)

	var boxIDs []uint64
	ctrl.db.Model(&models.Mailbox{}).Where("owner_type = ? AND user_id = ? AND status = ?", models.MailboxOwnerMember, uid, models.MailboxStatusActive).Pluck("id", &boxIDs)
	if len(boxIDs) > 0 {
		ctrl.db.Model(&models.MailMessage{}).Where("mailbox_id IN ? AND folder = ? AND is_read = ? AND snoozed_until IS NULL", boxIDs, models.MailFolderInbox, false).Count(&unreadMail)
	}

	strength := 0
	if hasProfile {
		checks := []bool{
			member.Name != "",
			member.RoleTitle != "",
			member.FocusArea != "",
			member.Bio != "",
			member.Location != "",
			member.AvatarMediaID != nil,
			len(member.Experiences) > 0,
			len(member.Educations) > 0,
			len(member.Links) > 0,
			len(boxIDs) > 0,
		}
		done := 0
		for _, ok := range checks {
			if ok {
				done++
			}
		}
		strength = done * 10
	}

	helpers.RespondSuccess(c, http.StatusOK, "Portal dashboard", gin.H{
		"models_count":      modelsCount,
		"work_count":        workCount,
		"research_count":    researchCount,
		"newsroom_count":    newsroomCount,
		"pending_revisions": pendingRevs,
		"unread_mail":       unreadMail,
		"profile_strength":  strength,
		"mailbox_count":     len(boxIDs),
		"member_slug":       member.Slug,
	})
}
