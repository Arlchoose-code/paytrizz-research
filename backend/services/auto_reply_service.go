package services

import (
	"fmt"
	"html"
	"log"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

// ShouldSkipAutoReply checks loop-prevention rules (self, automated senders, bulk headers).
func ShouldSkipAutoReply(box *models.Mailbox, senderAddr, listUnsub, autoSubmitted string) bool {
	if box == nil || !box.AutoReplyEnabled || strings.TrimSpace(box.AutoReplyBody) == "" {
		return true
	}
	now := time.Now()
	if box.AutoReplyStartAt != nil && now.Before(*box.AutoReplyStartAt) {
		return true
	}
	if box.AutoReplyEndAt != nil && now.After(*box.AutoReplyEndAt) {
		return true
	}
	sender := strings.ToLower(strings.TrimSpace(senderAddr))
	if sender == "" || sender == strings.ToLower(box.Address) {
		return true
	}
	if strings.TrimSpace(listUnsub) != "" {
		return true
	}
	autoSub := strings.ToLower(strings.TrimSpace(autoSubmitted))
	if autoSub != "" && autoSub != "no" {
		return true
	}
	for _, prefix := range []string{"noreply@", "no-reply@", "donotreply@", "do-not-reply@", "mailer-daemon@", "postmaster@", "bounce@", "bounces@"} {
		if strings.HasPrefix(sender, prefix) {
			return true
		}
	}
	return false
}

// MaybeQueueAutoReply creates a loop-safe, 24h-deduplicated out-of-office reply in mail_messages (queued for worker).
func MaybeQueueAutoReply(db *gorm.DB, box *models.Mailbox, senderAddr, origSubject, origRFCID, listUnsub, autoSubmitted string) {
	if db == nil || ShouldSkipAutoReply(box, senderAddr, listUnsub, autoSubmitted) {
		return
	}
	sender := strings.ToLower(strings.TrimSpace(senderAddr))
	now := time.Now()
	cutoff := now.Add(-24 * time.Hour)
	var recent int64
	db.Model(&models.MailAutoReplyLog{}).
		Where("mailbox_id = ? AND sender_address = ? AND replied_at >= ?", box.ID, sender, cutoff).
		Count(&recent)
	if recent > 0 {
		return
	}

	subject := strings.TrimSpace(box.AutoReplySubject)
	if subject == "" {
		base := strings.TrimSpace(origSubject)
		if base == "" {
			base = "Your message"
		}
		subject = "Auto-Reply: " + base
	}
	subject = helpers.StripCRLF(subject)
	bodyText := strings.TrimSpace(box.AutoReplyBody)
	bodyHTML := "<p>" + strings.ReplaceAll(html.EscapeString(bodyText), "\n", "<br>") + "</p>"
	sendAfter := now.Add(2 * time.Second)
	domain := "paytrizz.com"
	if config.AppConfig != nil && config.AppConfig.MailDomain != "" {
		domain = config.AppConfig.MailDomain
	}
	rfcID := fmt.Sprintf("<auto-%d-%d@%s>", box.ID, now.UnixNano(), domain)
	var inReplyTo *string
	if strings.TrimSpace(origRFCID) != "" {
		v := helpers.StripCRLF(origRFCID)
		inReplyTo = &v
	}

	msg := models.MailMessage{
		MailboxID:      box.ID,
		Direction:      models.MailDirectionOutbound,
		Folder:         models.MailFolderSent,
		State:          models.MailStateQueued,
		RFCMessageID:   &rfcID,
		InReplyTo:      inReplyTo,
		FromAddress:    box.Address,
		FromName:       box.DisplayName,
		ToJSON:         models.MailAddressList{{Address: sender}},
		Subject:        subject,
		Snippet:        helpers.TruncateRunes(bodyText, 180),
		BodyText:       bodyText,
		BodyHTML:       &bodyHTML,
		IsRead:         true,
		DeliveryStatus: models.MailDeliveryPending,
		SendAfter:      &sendAfter,
		SortAt:         now,
	}
	if err := db.Create(&msg).Error; err != nil {
		log.Printf("[AutoReply] failed to queue reply for mailbox %d: %v", box.ID, err)
		return
	}
	_ = db.Create(&models.MailAutoReplyLog{
		MailboxID:     box.ID,
		SenderAddress: sender,
		RepliedAt:     now,
	}).Error
}
