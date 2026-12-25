package middlewares

import (
	"net/http"
	"paytrizz-research-backend/config"
	"strings"

	"github.com/gin-gonic/gin"
)

func CORS() gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := strings.TrimRight(c.GetHeader("Origin"), "/")
		allowed := map[string]bool{}
		if config.AppConfig != nil {
			if config.AppConfig.FrontendURL != "" {
				allowed[strings.TrimRight(config.AppConfig.FrontendURL, "/")] = true
			}
			if config.AppConfig.WebmailURL != "" {
				allowed[strings.TrimRight(config.AppConfig.WebmailURL, "/")] = true
			}
		}

		if origin != "" && allowed[origin] {
			c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
			c.Writer.Header().Set("Vary", "Origin")
			c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
			c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token, Authorization, Accept, X-Request-ID")
			c.Writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		}

		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}
