package middlewares

import (
	"net/http"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
)

func RequireRole(allowedRoles ...models.UserRole) gin.HandlerFunc {
	return func(c *gin.Context) {
		role, ok := helpers.GetUserRole(c)
		if !ok {
			helpers.RespondError(c, http.StatusForbidden, "Access forbidden")
			c.Abort()
			return
		}
		for _, allowed := range allowedRoles {
			if role == allowed {
				c.Next()
				return
			}
		}
		helpers.RespondError(c, http.StatusForbidden, "You do not have permission to access this resource")
		c.Abort()
	}
}
