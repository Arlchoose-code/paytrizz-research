package routes

import (
	"time"

	"paytrizz-research-backend/controllers/public"
	"paytrizz-research-backend/middlewares"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
)

func RegisterPublicRoutes(
	r *gin.RouterGroup,
	authCtrl *public.AuthController,
	settingCtrl *public.SettingController,
	pageCtrl *public.PageController,
	seoCtrl *public.SEOController,
	menuCtrl *public.MenuController,
	socialCtrl *public.SocialLinkController,
	catCtrl *public.CategoryController,
	tagCtrl *public.TagController,
	modelCtrl *public.AIModelController,
	workCtrl *public.WorkProjectController,
	pubCtrl *public.PublicationController,
	teamCtrl *public.TeamMemberController,
	inqCtrl *public.InquiryController,
	newsCtrl *public.NewsletterController,
	searchCtrl *public.SearchController,
	analyticsCtrl *public.AnalyticsController,
	notifCtrl *public.NotificationController,
	tokenService *services.TokenService,
) {
	loginLim := middlewares.NewRateLimiter(10, time.Minute)
	forgotLim := middlewares.NewRateLimiter(5, time.Minute)
	formLim := middlewares.NewRateLimiter(12, time.Minute)
	refreshLim := middlewares.NewRateLimiter(30, time.Minute)

	auth := r.Group("/auth")
	{
		auth.POST("/login", loginLim.Middleware("login"), authCtrl.Login)
		auth.POST("/2fa/verify-login", loginLim.Middleware("2fa_verify"), authCtrl.Verify2FALogin)
		auth.POST("/2fa/resend-login", forgotLim.Middleware("2fa_resend"), authCtrl.Resend2FALogin)
		auth.POST("/refresh", refreshLim.Middleware("refresh"), authCtrl.Refresh)
		auth.POST("/logout", authCtrl.Logout)
		auth.POST("/forgot-password", forgotLim.Middleware("forgot"), authCtrl.ForgotPassword)
		auth.POST("/reset-password", forgotLim.Middleware("reset"), authCtrl.ResetPassword)
		auth.POST("/sso/exchange", loginLim.Middleware("sso"), authCtrl.ExchangeSSOTicket)

		protected := auth.Group("")
		protected.Use(middlewares.AuthRequired(tokenService))
		protected.Use(middlewares.CSRFProtection())
		{
			protected.GET("/me", authCtrl.Me)
			protected.POST("/change-password", authCtrl.ChangePassword)
			protected.POST("/accept-mail-policy", authCtrl.AcceptMailPolicy)
			protected.GET("/sessions", authCtrl.GetSessions)
			protected.DELETE("/sessions/:id", authCtrl.RevokeSession)
			protected.POST("/sessions/revoke-others", authCtrl.RevokeOtherSessions)

			protected.POST("/2fa/send-enable-code", forgotLim.Middleware("2fa_setup"), authCtrl.SendEnable2FACode)
			protected.POST("/2fa/enable", authCtrl.Enable2FA)
			protected.POST("/2fa/disable", authCtrl.Disable2FA)
			protected.POST("/2fa/recovery-codes", authCtrl.RegenerateRecoveryCodes)

			sso := protected.Group("/sso")
			sso.Use(middlewares.RequirePasswordChanged())
			sso.POST("/ticket", authCtrl.CreateSSOTicket)
		}
	}

	notifs := r.Group("/notifications")
	notifs.Use(middlewares.AuthRequired(tokenService))
	notifs.Use(middlewares.CSRFProtection())
	{
		notifs.GET("", notifCtrl.Index)
		notifs.GET("/unread-count", notifCtrl.UnreadCount)
		notifs.PUT("/:id/read", notifCtrl.MarkRead)
		notifs.POST("/read-all", notifCtrl.MarkAllRead)
	}

	r.GET("/search", refreshLim.Middleware("search"), searchCtrl.Index)
	r.POST("/analytics/view", refreshLim.Middleware("view"), analyticsCtrl.TrackView)

	r.GET("/settings", settingCtrl.Index)
	r.GET("/pages/:key", pageCtrl.Show)
	r.GET("/seo/:page_key", seoCtrl.Show)
	r.GET("/menus", menuCtrl.Index)
	r.GET("/socials", socialCtrl.Index)
	r.GET("/categories", catCtrl.Index)
	r.GET("/tags", tagCtrl.Index)

	r.GET("/models", modelCtrl.Index)
	r.GET("/models/:slug", modelCtrl.Show)
	r.GET("/work", workCtrl.Index)
	r.GET("/work/:slug", workCtrl.Show)
	r.GET("/publications", pubCtrl.Index)
	r.GET("/publications/:slug", pubCtrl.Show)
	r.GET("/team", teamCtrl.Index)
	r.GET("/team/:slug", teamCtrl.Show)

	r.POST("/inquiries", formLim.Middleware("inquiry"), inqCtrl.Store)
	r.POST("/newsletter/subscribe", formLim.Middleware("newsletter"), newsCtrl.Subscribe)
	r.POST("/newsletter/unsubscribe", formLim.Middleware("newsletter"), newsCtrl.Unsubscribe)
}
