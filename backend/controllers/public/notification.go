package public

import (
	"net/http"
	"strconv"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type NotificationController struct {
	db *gorm.DB
}

func NewNotificationController(db *gorm.DB) *NotificationController {
	return &NotificationController{db: db}
}

func (ctrl *NotificationController) Index(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var items []models.Notification
	ctrl.db.Where("user_id = ?", uid).Order("created_at DESC").Limit(30).Find(&items)
	var unread int64
	ctrl.db.Model(&models.Notification{}).Where("user_id = ? AND is_read = ?", uid, false).Count(&unread)
	helpers.RespondSuccess(c, http.StatusOK, "Notifications", gin.H{
		"items":        items,
		"unread_count": unread,
	})
}

func (ctrl *NotificationController) UnreadCount(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var unread int64
	ctrl.db.Model(&models.Notification{}).Where("user_id = ? AND is_read = ?", uid, false).Count(&unread)
	helpers.RespondSuccess(c, http.StatusOK, "Unread count", gin.H{"unread_count": unread})
}

func (ctrl *NotificationController) MarkRead(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || id == 0 {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid notification ID")
		return
	}
	now := time.Now()
	ctrl.db.Model(&models.Notification{}).
		Where("id = ? AND user_id = ?", id, uid).
		Updates(map[string]interface{}{"is_read": true, "read_at": now})
	helpers.RespondSuccess(c, http.StatusOK, "Notification marked read", nil)
}

func (ctrl *NotificationController) MarkAllRead(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	now := time.Now()
	ctrl.db.Model(&models.Notification{}).
		Where("user_id = ? AND is_read = ?", uid, false).
		Updates(map[string]interface{}{"is_read": true, "read_at": now})
	helpers.RespondSuccess(c, http.StatusOK, "All notifications marked read", nil)
}
