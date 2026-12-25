package middlewares

import (
	"net/http"
	"paytrizz-research-backend/helpers"

	"github.com/gin-gonic/gin"
)

// RequirePasswordChanged blocks access to portal, webmail, and SSO endpoints until temporary password is changed.
func RequirePasswordChanged() gin.HandlerFunc {
	return func(c *gin.Context) {
		mustChange, _ := c.Get(helpers.CtxMustChangePassword)
		if b, ok := mustChange.(bool); ok && b {
			c.JSON(http.StatusForbidden, gin.H{
				"success": false,
				"message": "You must change your temporary password before continuing.",
				"errors":  map[string][]string{"password": {"PASSWORD_CHANGE_REQUIRED"}},
			})
			c.Abort()
			return
		}
		c.Next()
	}
}
