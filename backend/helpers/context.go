package helpers

import (
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
)

const (
	CtxUserID             = "UserID"
	CtxUserRole           = "UserRole"
	CtxUserEmail          = "UserEmail"
	CtxMustChangePassword = "MustChangePassword"
)

func GetUserID(c *gin.Context) (uint64, bool) {
	v, exists := c.Get(CtxUserID)
	if !exists || v == nil {
		return 0, false
	}
	id, ok := v.(uint64)
	return id, ok && id > 0
}

func GetUserRole(c *gin.Context) (models.UserRole, bool) {
	v, exists := c.Get(CtxUserRole)
	if !exists || v == nil {
		return "", false
	}
	role, ok := v.(models.UserRole)
	return role, ok
}

func IsAdmin(c *gin.Context) bool {
	role, ok := GetUserRole(c)
	return ok && role == models.RoleAdmin
}
