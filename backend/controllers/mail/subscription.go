package mail

import (
	"net/http"
	"strconv"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SubscriptionController struct {
	db             *gorm.DB
	mailboxService *services.MailboxService
	logService     *services.MailLogService
}

func NewSubscriptionController(db *gorm.DB, mailboxSvc *services.MailboxService, logSvc *services.MailLogService) *SubscriptionController {
	return &SubscriptionController{db: db, mailboxService: mailboxSvc, logService: logSvc}
}

func (ctrl *SubscriptionController) Index(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	ids, _ := ctrl.mailboxService.AccessibleMailboxIDs(uid, helpers.IsAdmin(c))
	if len(ids) == 0 {
		helpers.RespondSuccess(c, http.StatusOK, "Subscriptions", []models.MailSubscription{})
		return
	}
	q := ctrl.db.Where("mailbox_id IN ?", ids)
	if mb := c.Query("mailbox_id"); mb != "" {
		if id, err := strconv.ParseUint(mb, 10, 64); err == nil && id > 0 {
			q = q.Where("mailbox_id = ?", id)
		}
	}
	var items []models.MailSubscription
	q.Order("last_seen_at DESC").Find(&items)
	for i := range items {
		if !helpers.ValidateSafeURL(items[i].UnsubscribeHTTP, false, false) {
			items[i].UnsubscribeHTTP = ""
		}
	}
	helpers.RespondSuccess(c, http.StatusOK, "Subscriptions", items)
}

func (ctrl *SubscriptionController) Unsubscribe(c *gin.Context) {
	ctrl.updateStatus(c, "unsubscribed", "unsubscribed")
}

func (ctrl *SubscriptionController) Block(c *gin.Context) {
	ctrl.updateStatus(c, "blocked", "blocked_sender")
}

func (ctrl *SubscriptionController) updateStatus(c *gin.Context, status, logEvent string) {
	uid, _ := helpers.GetUserID(c)
	ids, _ := ctrl.mailboxService.AccessibleMailboxIDs(uid, helpers.IsAdmin(c))
	subID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	var sub models.MailSubscription
	if err := ctrl.db.Where("id = ? AND mailbox_id IN ?", subID, ids).First(&sub).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Subscription not found")
		return
	}
	ctrl.db.Model(&sub).Update("status", status)
	ctrl.logService.Record(&uid, &sub.MailboxID, sub.SenderAddress, logEvent, map[string]interface{}{"sender_address": sub.SenderAddress}, c.ClientIP(), c.GetHeader("User-Agent"))
	helpers.RespondSuccess(c, http.StatusOK, "Subscription updated", sub)
}
