package routes

import (
	"paytrizz-research-backend/controllers/mail"
	"paytrizz-research-backend/middlewares"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
)

func RegisterMailRoutes(
	r *gin.RouterGroup,
	boxCtrl *mail.MailboxController,
	msgCtrl *mail.MessageController,
	attCtrl *mail.AttachmentController,
	lblCtrl *mail.LabelController,
	subCtrl *mail.SubscriptionController,
	cannedCtrl *mail.CannedReplyController,
	tokenService *services.TokenService,
) {
	cr := r.Group("/canned-replies")
	cr.Use(middlewares.AuthRequired(tokenService))
	cr.Use(middlewares.RequirePasswordChanged())
	cr.Use(middlewares.CSRFProtection())
	{
		cr.GET("", cannedCtrl.Index)
		cr.POST("", cannedCtrl.Store)
		cr.PUT("/:id", cannedCtrl.Update)
		cr.DELETE("/:id", cannedCtrl.Destroy)
	}

	g := r.Group("/mail")
	g.Use(middlewares.AuthRequired(tokenService))
	g.Use(middlewares.RequirePasswordChanged())
	g.Use(middlewares.CSRFProtection())
	{
		g.GET("/mailboxes", boxCtrl.Index)
		g.POST("/mailboxes", boxCtrl.Store)
		g.PUT("/mailboxes/:id", boxCtrl.Update)
		g.DELETE("/mailboxes/:id", boxCtrl.Destroy)
		g.POST("/mailboxes/:id/restore", boxCtrl.Restore)

		g.GET("/labels", lblCtrl.Index)
		g.POST("/labels", lblCtrl.Store)
		g.PUT("/labels/:id", lblCtrl.Update)
		g.DELETE("/labels/:id", lblCtrl.Destroy)
		g.PUT("/messages/:id/labels", lblCtrl.Assign)

		g.GET("/subscriptions", subCtrl.Index)
		g.POST("/subscriptions/:id/unsubscribe", subCtrl.Unsubscribe)
		g.POST("/subscriptions/:id/block", subCtrl.Block)

		g.POST("/attachments", attCtrl.Upload)
		g.GET("/attachments/:id/download", attCtrl.Download)
		g.DELETE("/attachments/:id", attCtrl.Destroy)

		g.GET("/counts", msgCtrl.Counts)
		g.GET("/messages", msgCtrl.Index)
		g.GET("/messages/:id", msgCtrl.Show)
		g.POST("/messages", msgCtrl.Compose)
		g.PUT("/messages/:id", msgCtrl.UpdateDraft)
		g.POST("/messages/:id/undo", msgCtrl.UndoSend)
		g.PUT("/messages/:id/move", msgCtrl.Move)
		g.PUT("/messages/:id/star", msgCtrl.Star)
		g.PUT("/messages/:id/read", msgCtrl.Read)
		g.PUT("/messages/:id/snooze", msgCtrl.Snooze)
		g.DELETE("/messages/:id", msgCtrl.Destroy)

		g.GET("/stream", msgCtrl.Stream)
	}
}
