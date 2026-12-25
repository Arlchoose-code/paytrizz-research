package database

import (
	"log"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

// AutoMigrate migrates all 52 tables cleanly in FK order
func AutoMigrate(db *gorm.DB) error {
	log.Println("[DB] Running AutoMigrate for 52 tables...")

	err := db.AutoMigrate(
		// Group A - Auth & Security (4)
		&models.User{},
		&models.RefreshToken{},
		&models.PasswordResetToken{},
		&models.SSOTicket{},
		&models.LoginOTP{},

		// Group C - Taxonomy & Media (3) (before team_members FK)
		&models.Category{},
		&models.Tag{},
		&models.Media{},

		// Group B - Team & Profiles (5)
		&models.TeamMember{},
		&models.MemberExperience{},
		&models.MemberEducation{},
		&models.MemberCertificate{},
		&models.MemberLink{},

		// Group D - Lab Content & Contributors (11)
		&models.AIModel{},
		&models.AIModelContributor{},
		&models.AIModelTag{},
		&models.WorkProject{},
		&models.WorkProjectContributor{},
		&models.WorkProjectImage{},
		&models.WorkProjectTag{},
		&models.Publication{},
		&models.PublicationContributor{},
		&models.PublicationTag{},
		&models.ContentRevision{},

		// Group E - CMS, SEO & Governance (8)
		&models.SiteSetting{},
		&models.Page{},
		&models.PageSection{},
		&models.SEOSetting{},
		&models.MenuItem{},
		&models.SocialLink{},
		&models.RevalidationJob{},
		&models.AuditLog{},

		// Group F - Inquiries, Newsletter & System Mail (5)
		&models.Inquiry{},
		&models.InquiryReply{},
		&models.NewsletterSubscriber{},
		&models.EmailTemplate{},
		&models.EmailOutbox{},

		// Group G - Webmail & Audit (10)
		&models.Mailbox{},
		&models.ReservedMailName{},
		&models.MailThread{},
		&models.MailMessage{},
		&models.MailAttachment{},
		&models.MailLabel{},
		&models.MailMessageLabel{},
		&models.MailSubscription{},
		&models.MailInboundEvent{},
		&models.MailLog{},
		&models.MailAutoReplyLog{},

		// Group H - v1.3 Notifications, Canned Replies, Broadcasts & Analytics (4)
		&models.Notification{},
		&models.CannedReply{},
		&models.NewsletterBroadcast{},
		&models.PageView{},
	)
	if err != nil {
		return err
	}

	log.Println("[DB] AutoMigrate completed successfully (52 tables)")
	return nil
}
