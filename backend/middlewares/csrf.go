package middlewares

import (
	"crypto/subtle"
	"net/http"
	"paytrizz-research-backend/helpers"

	"github.com/gin-gonic/gin"
)

// CSRFProtection enforces double-submit cookie verification on ALL cookie-authenticated mutations.
func CSRFProtection() gin.HandlerFunc {
	return func(c *gin.Context) {
		method := c.Request.Method
		if method == http.MethodGet || method == http.MethodHead || method == http.MethodOptions {
			c.Next()
			return
		}

		// Require CSRF verification whenever session cookie authentication is present
		accessCookie, accessErr := c.Cookie("access_token")
		if accessErr != nil || accessCookie == "" {
			c.Next()
			return
		}

		cookieToken, err := c.Cookie("csrf_token")
		headerToken := c.GetHeader("X-CSRF-Token")
		if err != nil || cookieToken == "" || headerToken == "" {
			helpers.RespondError(c, http.StatusForbidden, "Missing CSRF token")
			c.Abort()
			return
		}
		if subtle.ConstantTimeCompare([]byte(cookieToken), []byte(headerToken)) != 1 {
			helpers.RespondError(c, http.StatusForbidden, "Invalid CSRF token")
			c.Abort()
			return
		}
		c.Next()
	}
}
