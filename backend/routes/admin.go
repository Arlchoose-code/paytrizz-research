package routes

import (
	"time"

	"paytrizz-research-backend/controllers/admin"
	"paytrizz-research-backend/middlewares"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
)

func RegisterAdminRoutes(
	r *gin.RouterGroup,
	dashCtrl *admin.DashboardController,
	teamCtrl *admin.TeamController,
	mediaCtrl *admin.MediaController,
	modelCtrl *admin.AIModelController,
	workCtrl *admin.WorkProjectController,
	pubCtrl *admin.PublicationController,
	revCtrl *admin.RevisionController,
	catCtrl *admin.CategoryController,
	tagCtrl *admin.TagController,
	inqCtrl *admin.InquiryController,
	newsCtrl *admin.NewsletterController,
	pageCtrl *admin.PageController,
	seoCtrl *admin.SEOSettingController,
	menuCtrl *admin.MenuController,
	socialCtrl *admin.SocialLinkController,
	settingCtrl *admin.SiteSettingController,
	tmplCtrl *admin.EmailTemplateController,
	outboxCtrl *admin.EmailOutboxController,
	mailSetCtrl *admin.MailSettingController,
	mailMonCtrl *admin.MailMonitorController,
	mailLogCtrl *admin.MailLogController,
	auditCtrl *admin.AuditLogController,
	analyticsCtrl *admin.AnalyticsController,
	tokenService *services.TokenService,
) {
	uploadLim := middlewares.NewRateLimiter(30, time.Minute)

	g := r.Group("/admin")
	g.Use(middlewares.AuthRequired(tokenService))
	g.Use(middlewares.RequireRole(models.RoleAdmin))
	g.Use(middlewares.RequirePasswordChanged())
	g.Use(middlewares.CSRFProtection())
	{
		g.GET("/dashboard", dashCtrl.Index)

		g.GET("/team", teamCtrl.Index)
		g.POST("/team", teamCtrl.Store)
		g.GET("/team/:id", teamCtrl.Show)
		g.PUT("/team/:id", teamCtrl.Update)
		g.DELETE("/team/:id", teamCtrl.Destroy)
		g.POST("/team/:id/reset-password", teamCtrl.ResetPassword)

		g.GET("/media", mediaCtrl.Index)
		g.POST("/media", uploadLim.Middleware("admin_upload"), mediaCtrl.Store)
		g.GET("/media/:id", mediaCtrl.Show)
		g.PUT("/media/:id", mediaCtrl.Update)
		g.DELETE("/media/:id", mediaCtrl.Destroy)
		g.GET("/media/:id/download", mediaCtrl.DownloadPrivate)

		g.GET("/models", modelCtrl.Index)
		g.POST("/models", modelCtrl.Store)
		g.GET("/models/:id", modelCtrl.Show)
		g.PUT("/models/:id", modelCtrl.Update)
		g.DELETE("/models/:id", modelCtrl.Destroy)

		g.GET("/work", workCtrl.Index)
		g.POST("/work", workCtrl.Store)
		g.GET("/work/:id", workCtrl.Show)
		g.PUT("/work/:id", workCtrl.Update)
		g.DELETE("/work/:id", workCtrl.Destroy)

		g.GET("/publications", pubCtrl.Index)
		g.POST("/publications", pubCtrl.Store)
		g.GET("/publications/:id", pubCtrl.Show)
		g.PUT("/publications/:id", pubCtrl.Update)
		g.DELETE("/publications/:id", pubCtrl.Destroy)

		g.GET("/revisions", revCtrl.Index)
		g.GET("/revisions/:id", revCtrl.Show)
		g.POST("/revisions/:id/review", revCtrl.Review)

		g.GET("/categories", catCtrl.Index)
		g.POST("/categories", catCtrl.Store)
		g.PUT("/categories/:id", catCtrl.Update)
		g.DELETE("/categories/:id", catCtrl.Destroy)

		g.GET("/tags", tagCtrl.Index)
		g.POST("/tags", tagCtrl.Store)
		g.PUT("/tags/:id", tagCtrl.Update)
		g.DELETE("/tags/:id", tagCtrl.Destroy)

		g.GET("/inquiries", inqCtrl.Index)
		g.GET("/inquiries/:id", inqCtrl.Show)
		g.PUT("/inquiries/:id", inqCtrl.Update)
		g.POST("/inquiries/:id/reply", inqCtrl.Reply)
		g.DELETE("/inquiries/:id", inqCtrl.Destroy)

		g.GET("/newsletter", newsCtrl.Index)
		g.GET("/newsletter/export", newsCtrl.ExportCSV)
		g.GET("/newsletter/broadcasts", newsCtrl.ListBroadcasts)
		g.POST("/newsletter/broadcasts", newsCtrl.CreateBroadcast)
		g.POST("/newsletter/broadcasts/:id/send", newsCtrl.SendBroadcast)
		g.DELETE("/newsletter/broadcasts/:id", newsCtrl.DestroyBroadcast)
		g.DELETE("/newsletter/:id", newsCtrl.Destroy)

		g.GET("/pages", pageCtrl.Index)
		g.GET("/pages/:id", pageCtrl.Show)
		g.PUT("/pages/:id", pageCtrl.Update)
		g.PUT("/pages/sections/:section_id", pageCtrl.UpdateSection)
		g.POST("/pages/:id/reorder-sections", pageCtrl.ReorderSections)

		g.GET("/seo", seoCtrl.Index)
		g.GET("/seo/:page_key", seoCtrl.Show)
		g.PUT("/seo/:page_key", seoCtrl.Update)

		g.GET("/menus", menuCtrl.Index)
		g.POST("/menus", menuCtrl.Store)
		g.PUT("/menus/:id", menuCtrl.Update)
		g.DELETE("/menus/:id", menuCtrl.Destroy)

		g.GET("/socials", socialCtrl.Index)
		g.POST("/socials", socialCtrl.Store)
		g.PUT("/socials/:id", socialCtrl.Update)
		g.DELETE("/socials/:id", socialCtrl.Destroy)

		g.GET("/settings", settingCtrl.Index)
		g.PUT("/settings/bulk", settingCtrl.BulkUpdate)
		g.PUT("/settings/:key", settingCtrl.Update)

		g.GET("/email-templates", tmplCtrl.Index)
		g.PUT("/email-templates/:id", tmplCtrl.Update)
		g.POST("/email-templates/:id/test", tmplCtrl.TestSend)

		g.GET("/email-outbox", outboxCtrl.Index)
		g.POST("/email-outbox/:id/retry", outboxCtrl.Retry)

		g.GET("/mail-settings", mailSetCtrl.Index)
		g.GET("/mail-settings/dns-check", mailSetCtrl.DNSCheck)
		g.POST("/reserved-mail-names", mailSetCtrl.StoreReserved)
		g.DELETE("/reserved-mail-names/:id", mailSetCtrl.DestroyReserved)

		g.GET("/mail-monitor", mailMonCtrl.Index)
		g.GET("/mail-monitor/:id", mailMonCtrl.ShowMailbox)
		g.GET("/mail-monitor/messages/:message_id", mailMonCtrl.ShowMessage)
		g.GET("/mail-monitor/attachments/:attachment_id/download", mailMonCtrl.DownloadAttachment)

		g.GET("/mail-logs", mailLogCtrl.Index)
		g.GET("/mail-logs/export", mailLogCtrl.ExportCSV)

		g.GET("/audit-logs", auditCtrl.Index)
		g.GET("/audit-logs/export", auditCtrl.ExportCSV)

		g.GET("/analytics/summary", analyticsCtrl.Summary)
	}
}
