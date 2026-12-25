package services

import (
	"strings"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

// ResolveThreadForMessage resolves or creates a thread STRICTLY scoped to mailboxID (fixes cross-tenant tampering).
func ResolveThreadForMessage(db *gorm.DB, mailboxID uint64, subject string, inReplyTo, referencesHDR *string) *models.MailThread {
	now := time.Now()
	var refs []string
	if inReplyTo != nil && strings.TrimSpace(*inReplyTo) != "" {
		refs = append(refs, strings.TrimSpace(*inReplyTo))
	}
	if referencesHDR != nil && strings.TrimSpace(*referencesHDR) != "" {
		refs = append(refs, strings.Fields(*referencesHDR)...)
	}

	for _, ref := range refs {
		var parent models.MailMessage
		if err := db.Select("thread_id").
			Where("mailbox_id = ? AND rfc_message_id = ?", mailboxID, ref).
			First(&parent).Error; err == nil && parent.ThreadID != nil && *parent.ThreadID > 0 {
			var th models.MailThread
			if err := db.First(&th, *parent.ThreadID).Error; err == nil {
				db.Model(&th).Updates(map[string]interface{}{
					"last_message_at": now,
					"message_count":   gorm.Expr("message_count + 1"),
				})
				return &th
			}
		}
	}

	norm := helpers.NormalizeMailSubject(subject)
	if norm == "" {
		norm = "(no subject)"
	}
	var existing models.MailThread
	if err := db.Where("mailbox_id = ? AND subject_norm = ?", mailboxID, norm).First(&existing).Error; err == nil {
		db.Model(&existing).Updates(map[string]interface{}{
			"last_message_at": now,
			"message_count":   gorm.Expr("message_count + 1"),
		})
		return &existing
	}

	created := models.MailThread{
		MailboxID:     mailboxID,
		SubjectNorm:   norm,
		LastMessageAt: now,
		MessageCount:  1,
	}
	if err := db.Create(&created).Error; err == nil {
		return &created
	}
	return nil
}
