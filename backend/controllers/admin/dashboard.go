package admin

import (
	"net/http"
	"time"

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
	var modelsCount, workCount, researchCount, newsroomCount, teamCount int64
	var newInquiries, newsletterCount, pendingModels, pendingWork, pendingPubs, pendingRevs, unreadCompanyMail int64
	var sent24h, received24h, bounced24h, complained24h int64

	ctrl.db.Model(&models.AIModel{}).Count(&modelsCount)
	ctrl.db.Model(&models.WorkProject{}).Count(&workCount)
	ctrl.db.Model(&models.Publication{}).Where("type = ?", models.PublicationTypeResearch).Count(&researchCount)
	ctrl.db.Model(&models.Publication{}).Where("type = ?", models.PublicationTypeNewsroom).Count(&newsroomCount)
	ctrl.db.Model(&models.TeamMember{}).Count(&teamCount)
	ctrl.db.Model(&models.Inquiry{}).Where("status = ?", "new").Count(&newInquiries)
	ctrl.db.Model(&models.NewsletterSubscriber{}).Where("status = ?", "active").Count(&newsletterCount)

	ctrl.db.Model(&models.AIModel{}).Where("status = ?", "pending").Count(&pendingModels)
	ctrl.db.Model(&models.WorkProject{}).Where("status = ?", "pending").Count(&pendingWork)
	ctrl.db.Model(&models.Publication{}).Where("status = ?", "pending").Count(&pendingPubs)
	ctrl.db.Model(&models.ContentRevision{}).Where("status = ?", "pending").Count(&pendingRevs)

	var companyIDs []uint64
	ctrl.db.Model(&models.Mailbox{}).Where("owner_type = ? AND status = ?", models.MailboxOwnerCompany, models.MailboxStatusActive).Pluck("id", &companyIDs)
	if len(companyIDs) > 0 {
		ctrl.db.Model(&models.MailMessage{}).Where("mailbox_id IN ? AND folder = ? AND is_read = ? AND snoozed_until IS NULL", companyIDs, models.MailFolderInbox, false).Count(&unreadCompanyMail)
	}

	since := time.Now().Add(-24 * time.Hour)
	ctrl.db.Model(&models.MailMessage{}).Where("direction = ? AND created_at >= ?", models.MailDirectionOutbound, since).Count(&sent24h)
	ctrl.db.Model(&models.MailMessage{}).Where("direction = ? AND created_at >= ?", models.MailDirectionInbound, since).Count(&received24h)
	ctrl.db.Model(&models.MailMessage{}).Where("delivery_status = ? AND updated_at >= ?", models.MailDeliveryBounced, since).Count(&bounced24h)
	ctrl.db.Model(&models.MailMessage{}).Where("delivery_status = ? AND updated_at >= ?", models.MailDeliveryComplained, since).Count(&complained24h)

	helpers.RespondSuccess(c, http.StatusOK, "Dashboard metrics", gin.H{
		"models_total":          modelsCount,
		"work_total":            workCount,
		"research_total":        researchCount,
		"newsroom_total":        newsroomCount,
		"team_total":            teamCount,
		"new_inquiries":         newInquiries,
		"newsletter_active":     newsletterCount,
		"pending_approvals":     pendingModels + pendingWork + pendingPubs + pendingRevs,
		"pending_models":        pendingModels,
		"pending_work":          pendingWork,
		"pending_publications":  pendingPubs,
		"pending_revisions":     pendingRevs,
		"unread_company_mail":   unreadCompanyMail,
		"mail_sent_24h":         sent24h,
		"mail_received_24h":     received24h,
		"mail_bounced_24h":      bounced24h,
		"mail_complained_24h":   complained24h,
	})
}
