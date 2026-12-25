package services

import (
	"errors"
	"fmt"
	"net/mail"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/structs"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type MailOutboundService struct {
	db     *gorm.DB
	sseHub *SSEHub
}

func NewMailOutboundService(db *gorm.DB, sseHub *SSEHub) *MailOutboundService {
	return &MailOutboundService{db: db, sseHub: sseHub}
}

func filterValidAddresses(in []models.MailAddressJSON) models.MailAddressList {
	out := models.MailAddressList{}
	for _, a := range in {
		addr := strings.ToLower(helpers.StripCRLF(a.Address))
		if addr == "" {
			continue
		}
		if _, err := mail.ParseAddress(addr); err == nil {
			out = append(out, models.MailAddressJSON{
				Name:    helpers.StripCRLF(a.Name),
				Address: addr,
			})
		}
	}
	return out
}

// attachOwnedFiles links unlinked or draft attachments to messageID, and safely clones attachments from accessible messages (e.g., Forward).
// Avoids MySQL RowsAffected==0 failures when re-saving a draft with already-attached files.
func (s *MailOutboundService) attachOwnedFiles(tx *gorm.DB, actorID uint64, accessibleBoxIDs []uint64, mailboxID, messageID uint64, draftID *uint64, attIDs []uint64) (bool, error) {
	if len(attIDs) == 0 {
		return false, nil
	}
	seen := map[uint64]bool{}
	unique := make([]uint64, 0, len(attIDs))
	for _, id := range attIDs {
		if id > 0 && !seen[id] {
			seen[id] = true
			unique = append(unique, id)
		}
	}
	if len(unique) == 0 {
		return false, nil
	}

	accessibleSet := map[uint64]bool{}
	for _, bid := range accessibleBoxIDs {
		accessibleSet[bid] = true
	}

	var atts []models.MailAttachment
	if err := tx.Where("id IN ?", unique).Find(&atts).Error; err != nil {
		return false, err
	}
	if len(atts) != len(unique) {
		return false, errors.New("one or more attachments were not found")
	}

	linkedCount := 0
	for _, att := range atts {
		belongsToActor := att.UploaderUserID != nil && *att.UploaderUserID == actorID
		belongsToAccessibleBox := att.MailboxID != nil && accessibleSet[*att.MailboxID]
		isAlreadyOnDraft := draftID != nil && att.MessageID != nil && *att.MessageID == *draftID

		if att.MessageID == nil {
			if !belongsToActor && !belongsToAccessibleBox {
				return false, errors.New("unauthorized attachment reference")
			}
			if err := tx.Model(&models.MailAttachment{}).Where("id = ?", att.ID).Updates(map[string]interface{}{
				"message_id": messageID,
				"mailbox_id": mailboxID,
			}).Error; err != nil {
				return false, err
			}
			linkedCount++
		} else if isAlreadyOnDraft && (belongsToActor || belongsToAccessibleBox) {
			if *att.MessageID != messageID || att.MailboxID == nil || *att.MailboxID != mailboxID {
				if err := tx.Model(&models.MailAttachment{}).Where("id = ?", att.ID).Updates(map[string]interface{}{
					"message_id": messageID,
					"mailbox_id": mailboxID,
				}).Error; err != nil {
					return false, err
				}
			}
			linkedCount++
		} else if belongsToAccessibleBox || belongsToActor {
			// Cloning an attachment from an existing message (e.g., Forward)
			clone := models.MailAttachment{
				MailboxID:      &mailboxID,
				UploaderUserID: att.UploaderUserID,
				MessageID:      &messageID,
				OriginalName:   att.OriginalName,
				StoredName:     att.StoredName,
				Mime:           att.Mime,
				SizeBytes:      att.SizeBytes,
				SHA256:         att.SHA256,
			}
			if err := tx.Create(&clone).Error; err != nil {
				return false, err
			}
			linkedCount++
		} else {
			return false, errors.New("one or more attachments are unauthorized")
		}
	}
	return linkedCount > 0, nil
}

// ComposeOrSend saves a draft, schedules, or queues a message with an 8s Undo Send window (defers internal delivery!).
func (s *MailOutboundService) ComposeOrSend(actorID uint64, accessibleBoxIDs []uint64, draftID *uint64, req structs.MailComposeRequest) (*models.MailMessage, error) {
	allowed := false
	for _, id := range accessibleBoxIDs {
		if id == req.MailboxID {
			allowed = true
			break
		}
	}
	if !allowed {
		return nil, errors.New("unauthorized sender mailbox")
	}

	var box models.Mailbox
	if err := s.db.Where("id = ? AND status = ?", req.MailboxID, models.MailboxStatusActive).First(&box).Error; err != nil {
		return nil, errors.New("sender mailbox not found")
	}

	toList := filterValidAddresses(req.To)
	ccList := filterValidAddresses(req.Cc)
	bccList := filterValidAddresses(req.Bcc)
	if !req.SaveAsDraft && len(toList) == 0 && len(ccList) == 0 && len(bccList) == 0 {
		return nil, errors.New("at least one valid recipient email address is required")
	}

	domain := "paytrizz.com"
	if config.AppConfig != nil && config.AppConfig.MailDomain != "" {
		domain = config.AppConfig.MailDomain
	}

	now := time.Now()
	cleanSubj := helpers.StripCRLF(req.Subject)
	if cleanSubj == "" {
		cleanSubj = "(no subject)"
	}
	cleanText := strings.TrimSpace(req.BodyText)
	var cleanHTML *string
	if req.BodyHTML != nil && strings.TrimSpace(*req.BodyHTML) != "" {
		san := helpers.SanitizeHTML(*req.BodyHTML)
		cleanHTML = &san
		if cleanText == "" {
			cleanText = helpers.HTMLToPlainText(san)
		}
	}
	snippet := helpers.TruncateRunes(cleanText, 180)
	rfcID := fmt.Sprintf("<%s@%s>", uuid.NewString(), domain)

	state := models.MailStateQueued
	folder := models.MailFolderSent
	var sendAfter, scheduledAt *time.Time
	if req.SaveAsDraft {
		state = models.MailStateDraft
		folder = models.MailFolderDrafts
	} else if req.ScheduledAt != nil && strings.TrimSpace(*req.ScheduledAt) != "" {
		parsed, err := time.Parse(time.RFC3339, strings.TrimSpace(*req.ScheduledAt))
		if err != nil {
			parsed, err = time.Parse("2006-01-02T15:04", strings.TrimSpace(*req.ScheduledAt))
		}
		if err != nil || !parsed.After(now) {
			return nil, errors.New("scheduled time must be a valid future timestamp")
		}
		state = models.MailStateScheduled
		scheduledAt = &parsed
	} else {
		sa := now.Add(8 * time.Second)
		sendAfter = &sa
	}

	var saved models.MailMessage
	err := s.db.Transaction(func(tx *gorm.DB) error {
		thread := ResolveThreadForMessage(tx, box.ID, cleanSubj, req.InReplyTo, req.ReferencesHDR)
		var threadID *uint64
		if thread != nil {
			threadID = &thread.ID
		}

		if draftID != nil && *draftID > 0 {
			if err := tx.Where("id = ? AND mailbox_id IN ? AND state = ?", *draftID, accessibleBoxIDs, models.MailStateDraft).First(&saved).Error; err != nil {
				return errors.New("draft not found or unauthorized")
			}
			saved.MailboxID = box.ID
			saved.ThreadID = threadID
			saved.FromAddress = box.Address
			saved.FromName = box.DisplayName
			saved.ToJSON = toList
			saved.CcJSON = ccList
			saved.BccJSON = bccList
			saved.Subject = cleanSubj
			saved.Snippet = snippet
			saved.BodyText = cleanText
			saved.BodyHTML = cleanHTML
			saved.InReplyTo = req.InReplyTo
			saved.ReferencesHDR = req.ReferencesHDR
			saved.RFCMessageID = &rfcID
			saved.Folder = folder
			saved.State = state
			saved.SendAfter = sendAfter
			saved.ScheduledAt = scheduledAt
			saved.SortAt = now
			if err := tx.Save(&saved).Error; err != nil {
				return err
			}
		} else {
			saved = models.MailMessage{
				MailboxID:      box.ID,
				ThreadID:       threadID,
				Direction:      models.MailDirectionOutbound,
				Folder:         folder,
				State:          state,
				RFCMessageID:   &rfcID,
				InReplyTo:      req.InReplyTo,
				ReferencesHDR:  req.ReferencesHDR,
				FromAddress:    box.Address,
				FromName:       box.DisplayName,
				ToJSON:         toList,
				CcJSON:         ccList,
				BccJSON:        bccList,
				Subject:        cleanSubj,
				Snippet:        snippet,
				BodyText:       cleanText,
				BodyHTML:       cleanHTML,
				IsRead:         true,
				SendAfter:      sendAfter,
				ScheduledAt:    scheduledAt,
				DeliveryStatus: models.MailDeliveryPending,
				SortAt:         now,
			}
			if err := tx.Create(&saved).Error; err != nil {
				return err
			}
		}

		hasAtt, err := s.attachOwnedFiles(tx, actorID, accessibleBoxIDs, box.ID, saved.ID, draftID, req.AttachmentIDs)
		if err != nil {
			return err
		}
		saved.HasAttachments = hasAtt
		if err := tx.Model(&saved).Update("has_attachments", hasAtt).Error; err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	if s.sseHub != nil {
		if box.OwnerType == models.MailboxOwnerCompany || box.UserID == nil {
			s.sseHub.BroadcastAdmins("message_updated", map[string]interface{}{"id": saved.ID, "mailbox_id": box.ID, "state": saved.State})
		} else {
			s.sseHub.BroadcastUser(*box.UserID, "message_updated", map[string]interface{}{"id": saved.ID, "mailbox_id": box.ID, "state": saved.State})
		}
	}
	return &saved, nil
}

// UndoSend atomically pulls a queued or scheduled message back to Drafts before the worker claims it.
func (s *MailOutboundService) UndoSend(accessibleBoxIDs []uint64, messageID uint64) error {
	now := time.Now()
	res := s.db.Model(&models.MailMessage{}).
		Where(
			"id = ? AND mailbox_id IN ? AND ((state = ? AND send_after > ?) OR state = ?)",
			messageID, accessibleBoxIDs, models.MailStateQueued, now, models.MailStateScheduled,
		).
		Updates(map[string]interface{}{
			"state":        models.MailStateDraft,
			"folder":       models.MailFolderDrafts,
			"send_after":   nil,
			"scheduled_at": nil,
		})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected != 1 {
		return errors.New("send window has already passed")
	}
	return nil
}
