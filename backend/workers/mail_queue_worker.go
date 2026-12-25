package workers

import (
	"fmt"
	"log"
	"net/mail"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"gorm.io/gorm"
)

type MailQueueWorker struct {
	db        *gorm.DB
	sseHub    *services.SSEHub
	sesClient *services.SESClientService
	stopCh    chan struct{}
	once      sync.Once
	wg        sync.WaitGroup
}

func NewMailQueueWorker(db *gorm.DB, sseHub *services.SSEHub, sesClient *services.SESClientService) *MailQueueWorker {
	return &MailQueueWorker{
		db:        db,
		sseHub:    sseHub,
		sesClient: sesClient,
		stopCh:    make(chan struct{}),
	}
}

func (w *MailQueueWorker) Start() {
	w.wg.Add(1)
	go func() {
		defer w.wg.Done()
		ticker := time.NewTicker(3 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				w.processDueMessages()
				w.processSnoozed()
			case <-w.stopCh:
				return
			}
		}
	}()
	log.Println("[Worker] MailQueueWorker started (3s interval)")
}

func (w *MailQueueWorker) Stop() {
	w.once.Do(func() { close(w.stopCh) })
	w.wg.Wait()
}

func (w *MailQueueWorker) mailDomainSuffix() string {
	domain := "paytrizz.com"
	if config.AppConfig != nil && config.AppConfig.MailDomain != "" {
		domain = config.AppConfig.MailDomain
	}
	return "@" + strings.ToLower(domain)
}

func (w *MailQueueWorker) processDueMessages() {
	now := time.Now()
	// Recover stuck "sending" messages older than 5 minutes back to queued (or failed if retries exhausted)
	staleCutoff := now.Add(-5 * time.Minute)
	w.db.Model(&models.MailMessage{}).
		Where("state = ? AND updated_at < ? AND retry_attempts < ?", "sending", staleCutoff, 5).
		Updates(map[string]interface{}{"state": models.MailStateQueued, "send_after": now})
	w.db.Model(&models.MailMessage{}).
		Where("state = ? AND updated_at < ? AND retry_attempts >= ?", "sending", staleCutoff, 5).
		Updates(map[string]interface{}{"state": models.MailStateFailed, "delivery_status": models.MailDeliveryFailed, "last_error": "Exceeded maximum retry attempts after stuck sending state"})

	var due []models.MailMessage
	if err := w.db.Where(
		"folder <> ? AND ((state = ? AND send_after <= ?) OR (state = ? AND scheduled_at <= ?) OR (state = ? AND direction = ? AND retry_attempts < ? AND send_after IS NOT NULL AND send_after <= ?))",
		models.MailFolderTrash,
		models.MailStateQueued, now,
		models.MailStateScheduled, now,
		models.MailStateFailed, models.MailDirectionOutbound, 5, now,
	).Limit(25).Find(&due).Error; err != nil {
		return
	}

	for _, msg := range due {
		// Atomic claim so multiple workers can never double-send
		res := w.db.Model(&models.MailMessage{}).
			Where("id = ? AND folder <> ? AND state IN ?", msg.ID, models.MailFolderTrash, []string{models.MailStateQueued, models.MailStateScheduled, models.MailStateFailed}).
			Update("state", "sending")
		if res.Error != nil || res.RowsAffected != 1 {
			continue
		}
		m := msg
		w.dispatch(&m)
	}
}

func (w *MailQueueWorker) dispatch(msg *models.MailMessage) {
	now := time.Now()
	suffix := w.mailDomainSuffix()

	var senderBox models.Mailbox
	hasSenderBox := w.db.Select("id", "owner_type", "user_id").First(&senderBox, msg.MailboxID).Error == nil

	// 1. Internal delivery (deferred until Undo Send window / scheduled time passes!)
	var all []models.MailAddressJSON
	all = append(all, msg.ToJSON...)
	all = append(all, msg.CcJSON...)
	all = append(all, msg.BccJSON...)

	seen := map[string]bool{}
	var extTo, extCc, extBcc []string
	var missingInternal []string
	deliveredInternal := 0

	splitAddrs := func(list models.MailAddressList, dest *[]string) {
		for _, a := range list {
			addr := strings.ToLower(strings.TrimSpace(a.Address))
			if addr == "" {
				continue
			}
			if !strings.HasSuffix(addr, suffix) {
				*dest = append(*dest, addr)
			}
		}
	}
	splitAddrs(msg.ToJSON, &extTo)
	splitAddrs(msg.CcJSON, &extCc)
	splitAddrs(msg.BccJSON, &extBcc)

	for _, r := range all {
		addr := strings.ToLower(strings.TrimSpace(r.Address))
		if addr == "" || seen[addr] || !strings.HasSuffix(addr, suffix) {
			continue
		}
		seen[addr] = true

		var targetBox models.Mailbox
		if err := w.db.Where("address = ? AND status = ?", addr, models.MailboxStatusActive).First(&targetBox).Error; err != nil {
			missingInternal = append(missingInternal, addr)
			continue
		}

		// Idempotency guard: prevent duplicate internal delivery when SES retries a mixed email
		if msg.RFCMessageID != nil && *msg.RFCMessageID != "" {
			var dup int64
			w.db.Model(&models.MailMessage{}).
				Where("mailbox_id = ? AND rfc_message_id = ? AND direction = ?", targetBox.ID, *msg.RFCMessageID, models.MailDirectionInternal).
				Count(&dup)
			if dup > 0 {
				deliveredInternal++
				continue
			}
		}

		thread := services.ResolveThreadForMessage(w.db, targetBox.ID, msg.Subject, msg.InReplyTo, msg.ReferencesHDR)
		var threadID *uint64
		if thread != nil {
			threadID = &thread.ID
		}

		copyMsg := models.MailMessage{
			MailboxID:      targetBox.ID,
			ThreadID:       threadID,
			Direction:      models.MailDirectionInternal,
			Folder:         models.MailFolderInbox,
			State:          models.MailStateReceived,
			RFCMessageID:   msg.RFCMessageID,
			InReplyTo:      msg.InReplyTo,
			ReferencesHDR:  msg.ReferencesHDR,
			FromAddress:    msg.FromAddress,
			FromName:       msg.FromName,
			ToJSON:         msg.ToJSON,
			CcJSON:         msg.CcJSON,
			BccJSON:        nil, // BCC strictly hidden
			Subject:        msg.Subject,
			Snippet:        msg.Snippet,
			BodyText:       msg.BodyText,
			BodyHTML:       msg.BodyHTML,
			HasAttachments: msg.HasAttachments,
			IsRead:         false,
			DeliveryStatus: models.MailDeliveryDelivered,
			SortAt:         now,
			ReceivedAt:     &now,
		}
		if err := w.db.Create(&copyMsg).Error; err == nil {
			deliveredInternal++
			if msg.HasAttachments {
				var origAtts []models.MailAttachment
				w.db.Where("message_id = ?", msg.ID).Find(&origAtts)
				for _, att := range origAtts {
					_ = w.db.Create(&models.MailAttachment{
						MailboxID:      &targetBox.ID,
						UploaderUserID: att.UploaderUserID,
						MessageID:      &copyMsg.ID,
						OriginalName:   att.OriginalName,
						StoredName:     att.StoredName,
						Mime:           att.Mime,
						SizeBytes:      att.SizeBytes,
						SHA256:         att.SHA256,
					}).Error
				}
			}
			w.notify(targetBox, "new_message", map[string]interface{}{
				"mailbox_id": targetBox.ID,
				"message_id": copyMsg.ID,
				"subject":    copyMsg.Subject,
				"from":       copyMsg.FromName,
			})
			if !strings.HasPrefix(strings.ToLower(copyMsg.Subject), "auto-reply:") {
				rfcVal := ""
				if copyMsg.RFCMessageID != nil {
					rfcVal = *copyMsg.RFCMessageID
				}
				services.MaybeQueueAutoReply(w.db, &targetBox, copyMsg.FromAddress, copyMsg.Subject, rfcVal, "", "")
			}
		}
	}

	// 2. External delivery via AWS SES
	if len(extTo)+len(extCc)+len(extBcc) > 0 {
		cleanName := helpers.StripCRLF(strings.NewReplacer(`"`, "", `<`, "", `>`, "").Replace(msg.FromName))
		fromHdr := (&mail.Address{Name: cleanName, Address: msg.FromAddress}).String()

		var atts []services.SESAttachment
		if msg.HasAttachments {
			base := "./storage/private/mail/attachments"
			if config.AppConfig != nil && config.AppConfig.PrivateStoragePath != "" {
				base = filepath.Join(config.AppConfig.PrivateStoragePath, "mail", "attachments")
			}
			absBase, _ := filepath.Abs(base)
			var dbAtts []models.MailAttachment
			w.db.Where("message_id = ?", msg.ID).Find(&dbAtts)
			for _, a := range dbAtts {
				target, _ := filepath.Abs(filepath.Join(absBase, filepath.Base(a.StoredName)))
				if rel, err := filepath.Rel(absBase, target); err != nil || strings.HasPrefix(rel, "..") {
					continue
				}
				if data, err := os.ReadFile(target); err == nil {
					atts = append(atts, services.SESAttachment{Filename: a.OriginalName, Mime: a.Mime, Data: data})
				}
			}
		}

		inReplyTo, refs, rfcID := "", "", ""
		if msg.InReplyTo != nil {
			inReplyTo = *msg.InReplyTo
		}
		if msg.ReferencesHDR != nil {
			refs = *msg.ReferencesHDR
		}
		if msg.RFCMessageID != nil {
			rfcID = *msg.RFCMessageID
		}

		sesID, err := w.sesClient.SendRawMessage(services.SESRawEmailOptions{
			From:          fromHdr,
			To:            extTo,
			Cc:            extCc,
			Bcc:           extBcc,
			Subject:       msg.Subject,
			BodyText:      msg.BodyText,
			BodyHTML:      msg.BodyHTML,
			MessageID:     rfcID,
			InReplyTo:     inReplyTo,
			ReferencesHDR: refs,
			Attachments:   atts,
		})
		if err != nil {
			// NEVER mark a failed email as Sent! Retry with exponential backoff up to 5 attempts.
			errStr := err.Error()
			attempts := msg.RetryAttempts + 1
			updates := map[string]interface{}{
				"state":           models.MailStateFailed,
				"delivery_status": models.MailDeliveryFailed,
				"retry_attempts":  attempts,
				"last_error":      errStr,
			}
			if attempts < 5 {
				backoff := time.Duration(1<<uint(attempts)) * 15 * time.Second
				if backoff > 30*time.Minute {
					backoff = 30 * time.Minute
				}
				updates["send_after"] = now.Add(backoff)
			} else {
				updates["send_after"] = nil
			}
			w.db.Model(&models.MailMessage{}).Where("id = ?", msg.ID).Updates(updates)
			if hasSenderBox {
				w.notify(senderBox, "message_updated", map[string]interface{}{
					"id":         msg.ID,
					"mailbox_id": msg.MailboxID,
					"state":      models.MailStateFailed,
				})
			}
			log.Printf("[MailQueueWorker] SES error for message %d (attempt %d): %v", msg.ID, attempts, err)
			return
		}
		var lastErr *string
		if len(missingInternal) > 0 {
			le := "Mailbox not found for: " + strings.Join(missingInternal, ", ")
			lastErr = &le
		}
		w.db.Model(&models.MailMessage{}).Where("id = ?", msg.ID).Updates(map[string]interface{}{
			"state":           models.MailStateSent,
			"delivery_status": models.MailDeliveryPending,
			"ses_message_id":  sesID,
			"sent_at":         now,
			"send_after":      nil,
			"last_error":      lastErr,
		})
		if hasSenderBox {
			w.notify(senderBox, "message_updated", map[string]interface{}{
				"id":         msg.ID,
				"mailbox_id": msg.MailboxID,
				"state":      models.MailStateSent,
			})
		}
		services.NewMailLogService(w.db).Record(nil, &msg.MailboxID, msg.FromAddress, "sent_mail", map[string]interface{}{
			"message_id":     msg.ID,
			"ses_message_id": sesID,
			"external_count": len(extTo) + len(extCc) + len(extBcc),
		}, "", "mail_queue_worker")
		return
	}

	// Internal-only message: fail explicitly if no internal mailbox matched
	if deliveredInternal == 0 && len(missingInternal) > 0 {
		errMsg := "Recipient mailbox not found: " + strings.Join(missingInternal, ", ")
		w.db.Model(&models.MailMessage{}).Where("id = ?", msg.ID).Updates(map[string]interface{}{
			"state":           models.MailStateFailed,
			"delivery_status": models.MailDeliveryFailed,
			"send_after":      nil,
			"retry_attempts":  5,
			"last_error":      errMsg,
		})
		if hasSenderBox {
			w.notify(senderBox, "message_updated", map[string]interface{}{
				"id":         msg.ID,
				"mailbox_id": msg.MailboxID,
				"state":      models.MailStateFailed,
			})
		}
		return
	}

	var lastErr *string
	if len(missingInternal) > 0 {
		le := fmt.Sprintf("Delivered to %d mailbox(es); not found: %s", deliveredInternal, strings.Join(missingInternal, ", "))
		lastErr = &le
	}
	w.db.Model(&models.MailMessage{}).Where("id = ?", msg.ID).Updates(map[string]interface{}{
		"state":           models.MailStateSent,
		"delivery_status": models.MailDeliveryDelivered,
		"sent_at":         now,
		"send_after":      nil,
		"last_error":      lastErr,
	})
	if hasSenderBox {
		w.notify(senderBox, "message_updated", map[string]interface{}{
			"id":         msg.ID,
			"mailbox_id": msg.MailboxID,
			"state":      models.MailStateSent,
		})
	}
	services.NewMailLogService(w.db).Record(nil, &msg.MailboxID, msg.FromAddress, "sent_mail", map[string]interface{}{
		"message_id":      msg.ID,
		"internal_only":   true,
		"recipient_count": deliveredInternal,
	}, "", "mail_queue_worker")
}

func (w *MailQueueWorker) processSnoozed() {
	now := time.Now()
	var snoozed []models.MailMessage
	if err := w.db.Where("snoozed_until IS NOT NULL AND snoozed_until <= ?", now).Limit(25).Find(&snoozed).Error; err != nil {
		return
	}
	for _, msg := range snoozed {
		if err := w.db.Model(&models.MailMessage{}).Where("id = ?", msg.ID).Updates(map[string]interface{}{
			"snoozed_until": nil,
			"folder":        models.MailFolderInbox,
			"is_read":       false,
			"sort_at":       now,
		}).Error; err != nil {
			continue
		}
		var box models.Mailbox
		if err := w.db.Select("id", "owner_type", "user_id").First(&box, msg.MailboxID).Error; err == nil {
			w.notify(box, "new_message", map[string]interface{}{
				"id":         msg.ID,
				"mailbox_id": msg.MailboxID,
				"subject":    msg.Subject,
				"is_snoozed": false,
			})
		}
	}
}

func (w *MailQueueWorker) notify(box models.Mailbox, event string, payload interface{}) {
	if w.sseHub == nil {
		return
	}
	if box.OwnerType == models.MailboxOwnerCompany || box.UserID == nil {
		w.sseHub.BroadcastAdmins(event, payload)
	} else {
		w.sseHub.BroadcastUser(*box.UserID, event, payload)
	}
}
