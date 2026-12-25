package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/controllers/admin"
	"paytrizz-research-backend/controllers/mail"
	"paytrizz-research-backend/controllers/portal"
	"paytrizz-research-backend/controllers/public"
	"paytrizz-research-backend/database"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/middlewares"
	"paytrizz-research-backend/routes"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/workers"

	"github.com/gin-gonic/gin"
)

func main() {
	cfg := config.LoadConfig()
	if cfg.IsProduction() {
		gin.SetMode(gin.ReleaseMode)
	}

	db := config.ConnectDatabase()
	if err := database.AutoMigrate(db); err != nil {
		log.Fatalf("AutoMigrate failed: %v", err)
	}
	if err := database.RunSeeders(db); err != nil {
		log.Fatalf("Seeding failed: %v", err)
	}

	_ = os.MkdirAll(cfg.PublicStoragePath, 0755)
	_ = os.MkdirAll(cfg.PrivateStoragePath+"/mail/attachments", 0700)

	// Core services
	tokenSvc := services.NewTokenService(db)
	turnstileSvc := services.NewTurnstileService(db)
	auditSvc := services.NewAuditService(db)
	authSvc := services.NewAuthService(db, tokenSvc, auditSvc)
	imgProc := services.NewImageProcessor()
	uploadSvc := services.NewUploadService(db, imgProc)
	revalSvc := services.NewRevalidateService(db)
	slugSvc := services.NewSlugService(db)
	outboxSvc := services.NewEmailOutboxService(db)
	sesSvc := services.NewSESClientService()
	mailLogSvc := services.NewMailLogService(db)
	mailboxSvc := services.NewMailboxService(db, mailLogSvc)
	sseHub := services.GlobalSSEHub
	mailSvc := services.NewMailService(db, sseHub)
	mailOutSvc := services.NewMailOutboundService(db, sseHub)

	// Optional in-process workers for local dev / single-node
	var outboxWorker *workers.EmailOutboxWorker
	var mailWorker *workers.MailQueueWorker
	var revalWorker *workers.RevalidationWorker
	if cfg.RunWorkersInProcess {
		outboxWorker = workers.NewEmailOutboxWorker(db, outboxSvc, sesSvc)
		mailWorker = workers.NewMailQueueWorker(db, sseHub, sesSvc)
		revalWorker = workers.NewRevalidationWorker(db)
		outboxWorker.Start()
		mailWorker.Start()
		revalWorker.Start()
	}

	// Gin router with explicit TrustedProxies (eliminates proxy spoofing warning)
	r := gin.New()
	if err := r.SetTrustedProxies(cfg.TrustedProxies); err != nil {
		log.Printf("Warning setting trusted proxies: %v", err)
	}
	r.Use(gin.Logger(), gin.Recovery(), middlewares.RequestID(), middlewares.SecurityHeaders(), middlewares.CORS())

	// Public media only (private storage is NEVER mounted here!)
	r.Static("/storage/media", cfg.PublicStoragePath)

	// Single-source SEO endpoints
	sitemapCtrl := public.NewSitemapController(db)
	robotsCtrl := public.NewRobotsController(db)
	r.GET("/sitemap.xml", sitemapCtrl.Index)
	r.GET("/robots.txt", robotsCtrl.Index)

	// AWS SES/SNS webhooks (signature verified)
	sesHookCtrl := public.NewSESHookController(db, sesSvc, sseHub)
	hooks := r.Group("/hooks/ses")
	{
		hooks.POST("/inbound", sesHookCtrl.Inbound)
		hooks.POST("/events", sesHookCtrl.Events)
	}

	// Controllers
	api := r.Group("/api")
	api.GET("/health", func(c *gin.Context) {
		helpers.RespondSuccess(c, http.StatusOK, "PayTrizz Research API is running", gin.H{
			"app":            cfg.AppName,
			"env":            cfg.AppEnv,
			"ses_configured": sesSvc.IsConfigured(),
		})
	})

	routes.RegisterPublicRoutes(
		api,
		public.NewAuthController(db, authSvc, tokenSvc, turnstileSvc, outboxSvc, auditSvc),
		public.NewSettingController(db),
		public.NewPageController(db),
		public.NewSEOController(db),
		public.NewMenuController(db),
		public.NewSocialLinkController(db),
		public.NewCategoryController(db),
		public.NewTagController(db),
		public.NewAIModelController(db),
		public.NewWorkProjectController(db),
		public.NewPublicationController(db),
		public.NewTeamMemberController(db),
		public.NewInquiryController(db, turnstileSvc, outboxSvc),
		public.NewNewsletterController(db, turnstileSvc),
		public.NewSearchController(db),
		public.NewAnalyticsController(db),
		public.NewNotificationController(db),
		tokenSvc,
	)

	adminMediaCtrl := admin.NewMediaController(db, uploadSvc, auditSvc)
	adminTagCtrl := admin.NewTagController(db, slugSvc, auditSvc)

	routes.RegisterPortalRoutes(
		api,
		portal.NewDashboardController(db),
		portal.NewProfileController(db, slugSvc, uploadSvc, revalSvc, auditSvc),
		portal.NewContentController(db, slugSvc, outboxSvc, auditSvc),
		portal.NewRevisionController(db, auditSvc),
		adminMediaCtrl,
		adminTagCtrl,
		tokenSvc,
	)

	routes.RegisterAdminRoutes(
		api,
		admin.NewDashboardController(db),
		admin.NewTeamController(db, authSvc, tokenSvc, slugSvc, mailboxSvc, outboxSvc, uploadSvc, revalSvc, auditSvc),
		adminMediaCtrl,
		admin.NewAIModelController(db, slugSvc, revalSvc, auditSvc, outboxSvc),
		admin.NewWorkProjectController(db, slugSvc, revalSvc, auditSvc, outboxSvc),
		admin.NewPublicationController(db, slugSvc, revalSvc, auditSvc, outboxSvc),
		admin.NewRevisionController(db, slugSvc, revalSvc, auditSvc, outboxSvc),
		admin.NewCategoryController(db, slugSvc, auditSvc),
		adminTagCtrl,
		admin.NewInquiryController(db, sesSvc, auditSvc),
		admin.NewNewsletterController(db, outboxSvc),
		admin.NewPageController(db, revalSvc, auditSvc),
		admin.NewSEOSettingController(db, revalSvc, auditSvc),
		admin.NewMenuController(db, revalSvc, auditSvc),
		admin.NewSocialLinkController(db, revalSvc, auditSvc),
		admin.NewSiteSettingController(db, revalSvc, auditSvc),
		admin.NewEmailTemplateController(db, outboxSvc, auditSvc),
		admin.NewEmailOutboxController(db, auditSvc),
		admin.NewMailSettingController(db, mailboxSvc, sesSvc, auditSvc),
		admin.NewMailMonitorController(db, mailLogSvc),
		admin.NewMailLogController(db),
		admin.NewAuditLogController(db),
		admin.NewAnalyticsController(db),
		tokenSvc,
	)

	routes.RegisterMailRoutes(
		api,
		mail.NewMailboxController(db, mailboxSvc),
		mail.NewMessageController(mailSvc, mailboxSvc, mailOutSvc, sseHub),
		mail.NewAttachmentController(db, mailboxSvc),
		mail.NewLabelController(db, mailboxSvc),
		mail.NewSubscriptionController(db, mailboxSvc, mailLogSvc),
		mail.NewCannedReplyController(db),
		tokenSvc,
	)

	srv := &http.Server{Addr: fmt.Sprintf(":%s", cfg.AppPort), Handler: r}
	go func() {
		log.Printf("PayTrizz Research backend listening on http://127.0.0.1:%s", cfg.AppPort)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server failed: %v", err)
		}
	}()

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig
	if outboxWorker != nil {
		outboxWorker.Stop()
		mailWorker.Stop()
		revalWorker.Stop()
	}
	auditSvc.Stop()
	sseHub.Stop()
	log.Println("Backend stopped cleanly.")
}
