package routes

import (
	"time"

	"paytrizz-research-backend/controllers/admin"
	"paytrizz-research-backend/controllers/portal"
	"paytrizz-research-backend/middlewares"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
)

func RegisterPortalRoutes(
	r *gin.RouterGroup,
	dashCtrl *portal.DashboardController,
	profileCtrl *portal.ProfileController,
	contentCtrl *portal.ContentController,
	revCtrl *portal.RevisionController,
	mediaCtrl *admin.MediaController,
	tagCtrl *admin.TagController,
	tokenService *services.TokenService,
) {
	uploadLim := middlewares.NewRateLimiter(20, time.Minute)

	g := r.Group("/portal")
	g.Use(middlewares.AuthRequired(tokenService))
	g.Use(middlewares.RequireRole(models.RoleMember, models.RoleAdmin))
	g.Use(middlewares.RequirePasswordChanged())
	g.Use(middlewares.CSRFProtection())
	{
		g.GET("/dashboard", dashCtrl.Index)
		g.GET("/profile", profileCtrl.Show)
		g.PUT("/profile", profileCtrl.Update)

		g.GET("/models", contentCtrl.IndexModels)
		g.POST("/models", contentCtrl.StoreModel)
		g.PUT("/models/:id", contentCtrl.UpdateModel)
		g.DELETE("/models/:id", contentCtrl.DestroyModel)

		g.GET("/work", contentCtrl.IndexWork)
		g.POST("/work", contentCtrl.StoreWork)
		g.PUT("/work/:id", contentCtrl.UpdateWork)
		g.DELETE("/work/:id", contentCtrl.DestroyWork)

		g.GET("/publications", contentCtrl.IndexPublications)
		g.POST("/publications", contentCtrl.StorePublication)
		g.PUT("/publications/:id", contentCtrl.UpdatePublication)
		g.DELETE("/publications/:id", contentCtrl.DestroyPublication)

		g.GET("/revisions", revCtrl.Index)
		g.POST("/revisions", revCtrl.Submit)

		g.GET("/media", mediaCtrl.Index)
		g.POST("/media", uploadLim.Middleware("portal_upload"), mediaCtrl.Store)
		g.GET("/media/:id/download", mediaCtrl.DownloadPrivate)
		g.DELETE("/media/:id", mediaCtrl.Destroy)

		g.GET("/tags", tagCtrl.Index)
		g.POST("/tags", tagCtrl.Store)
	}
}
