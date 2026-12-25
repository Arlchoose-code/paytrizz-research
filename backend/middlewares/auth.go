package middlewares

import (
	"net/http"
	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"strings"

	"github.com/gin-gonic/gin"
)

func AuthRequired(tokenService *services.TokenService) gin.HandlerFunc {
	return func(c *gin.Context) {
		var tokenStr string
		if cookieVal, err := c.Cookie("access_token"); err == nil && cookieVal != "" {
			tokenStr = cookieVal
		}
		if tokenStr == "" {
			authHeader := c.GetHeader("Authorization")
			if strings.HasPrefix(authHeader, "Bearer ") {
				tokenStr = strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
			}
		}
		if tokenStr == "" {
			helpers.RespondError(c, http.StatusUnauthorized, "Authentication required")
			c.Abort()
			return
		}

		claims, err := tokenService.ValidateAccessToken(tokenStr)
		if err != nil {
			helpers.RespondError(c, http.StatusUnauthorized, "Invalid or expired session. Please sign in again.")
			c.Abort()
			return
		}

		// Always verify account is still active and read live must_change_password state
		var user models.User
		if err := config.DB.Select("id", "role", "email", "is_active", "must_change_password").First(&user, claims.UserID).Error; err != nil || !user.IsActive {
			helpers.RespondError(c, http.StatusUnauthorized, "Account is inactive or unavailable. Please sign in again.")
			c.Abort()
			return
		}

		c.Set(helpers.CtxUserID, user.ID)
		c.Set(helpers.CtxUserRole, user.Role)
		c.Set(helpers.CtxUserEmail, user.Email)
		c.Set(helpers.CtxMustChangePassword, user.MustChangePassword)
		c.Next()
	}
}
