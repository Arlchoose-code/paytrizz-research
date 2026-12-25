package services

import (
	"errors"
	"strings"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/structs"

	"gorm.io/gorm"
)

type MailService struct {
	db     *gorm.DB
	sseHub *SSEHub
}

func NewMailService(db *gorm.DB, sseHub *SSEHub) *MailService {
	return &MailService{db: db, sseHub: sseHub}
}

func (s *MailService) notifyMailbox(mailboxID uint64, event string, payload interface{}) {
	if s.sseHub == nil {
		return
	}
	var box models.Mailbox
	if err := s.db.Select("owner_type", "user_id").First(&box, mailboxID).Error; err != nil {
		return
	}
	if box.OwnerType == models.MailboxOwnerCompany || box.UserID == nil {
		s.sseHub.BroadcastAdmins(event, payload)
	} else {
		s.sseHub.BroadcastUser(*box.UserID, event, payload)
	}
}

// GetFolderCounts runs isolated queries per folder (fixes GORM statement mutation bug!).
func (s *MailService) GetFolderCounts(accessibleBoxIDs []uint64) structs.MailFolderCountsResponse {
	var resp structs.MailFolderCountsResponse
	if len(accessibleBoxIDs) == 0 {
		return resp
	}

	base := func() *gorm.DB {
		return s.db.Model(&models.MailMessage{}).Where("mailbox_id IN ?", accessibleBoxIDs)
	}

	var n int64
	base().Where("folder = ? AND is_read = ? AND snoozed_until IS NULL", models.MailFolderInbox, false).Count(&n)
	resp.Inbox = int(n)

	base().Where("is_starred = ? AND folder <> ?", true, models.MailFolderTrash).Count(&n)
	resp.Starred = int(n)

	base().Where("snoozed_until IS NOT NULL AND folder <> ?", models.MailFolderTrash).Count(&n)
	resp.Snoozed = int(n)

	base().Where("folder = ? AND state IN ?", models.MailFolderSent, []string{models.MailStateSent, models.MailStateQueued, models.MailStateFailed}).Count(&n)
	resp.Sent = int(n)

	base().Where("folder = ? AND state = ?", models.MailFolderDrafts, models.MailStateDraft).Count(&n)
	resp.Drafts = int(n)

	base().Where("state = ? AND folder <> ?", models.MailStateScheduled, models.MailFolderTrash).Count(&n)
	resp.Scheduled = int(n)

	base().Where("folder = ?", models.MailFolderArchive).Count(&n)
	resp.Archive = int(n)

	base().Where("folder NOT IN ?", []string{models.MailFolderSpam, models.MailFolderTrash}).Count(&n)
	resp.AllMail = int(n)

	base().Where("folder = ?", models.MailFolderSpam).Count(&n)
	resp.Spam = int(n)

	base().Where("folder = ?", models.MailFolderTrash).Count(&n)
	resp.Trash = int(n)

	return resp
}

func (s *MailService) ListMessages(accessibleBoxIDs []uint64, folder, search string, labelID uint64, page, perPage int) ([]models.MailMessage, int64, error) {
	if len(accessibleBoxIDs) == 0 {
		return []models.MailMessage{}, 0, nil
	}
	q := s.db.Model(&models.MailMessage{}).
		Preload("Mailbox").
		Preload("Labels").
		Where("mailbox_id IN ?", accessibleBoxIDs)

	switch strings.ToLower(folder) {
	case "inbox", "":
		q = q.Where("folder = ? AND snoozed_until IS NULL", models.MailFolderInbox)
	case "starred":
		q = q.Where("is_starred = ? AND folder <> ?", true, models.MailFolderTrash)
	case "snoozed":
		q = q.Where("snoozed_until IS NOT NULL AND folder <> ?", models.MailFolderTrash)
	case "sent":
		q = q.Where("folder = ? AND state IN ?", models.MailFolderSent, []string{models.MailStateSent, models.MailStateQueued, models.MailStateFailed})
	case "drafts":
		q = q.Where("folder = ? AND state = ?", models.MailFolderDrafts, models.MailStateDraft)
	case "scheduled":
		q = q.Where("state = ? AND folder <> ?", models.MailStateScheduled, models.MailFolderTrash)
	case "archive":
		q = q.Where("folder = ?", models.MailFolderArchive)
	case "all", "all_mail":
		q = q.Where("folder NOT IN ?", []string{models.MailFolderSpam, models.MailFolderTrash})
	case "spam":
		q = q.Where("folder = ?", models.MailFolderSpam)
	case "trash":
		q = q.Where("folder = ?", models.MailFolderTrash)
	}

	if labelID > 0 {
		q = q.Joins("JOIN mail_message_labels mml ON mml.message_id = mail_messages.id AND mml.label_id = ?", labelID)
	}

	if trimmed := strings.TrimSpace(search); trimmed != "" {
		q = applyMailSearch(q, trimmed)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var msgs []models.MailMessage
	offset := (page - 1) * perPage
	if err := q.Order("sort_at DESC, id DESC").Offset(offset).Limit(perPage).Find(&msgs).Error; err != nil {
		return nil, 0, err
	}
	return msgs, total, nil
}

func applyMailSearch(q *gorm.DB, search string) *gorm.DB {
	tokens := strings.Fields(search)
	for _, tok := range tokens {
		lower := strings.ToLower(tok)
		switch {
		case strings.HasPrefix(lower, "from:"):
			term := "%" + helpers.EscapeLike(tok[5:]) + "%"
			q = q.Where("(from_address LIKE ? OR from_name LIKE ?)", term, term)
		case strings.HasPrefix(lower, "subject:"):
			term := "%" + helpers.EscapeLike(tok[8:]) + "%"
			q = q.Where("subject LIKE ?", term)
		case lower == "has:attachment":
			q = q.Where("has_attachments = ?", true)
		case lower == "is:unread":
			q = q.Where("is_read = ?", false)
		case lower == "is:starred":
			q = q.Where("is_starred = ?", true)
		default:
			term := "%" + helpers.EscapeLike(tok) + "%"
			q = q.Where("(subject LIKE ? OR snippet LIKE ? OR from_address LIKE ? OR from_name LIKE ?)", term, term, term, term)
		}
	}
	return q
}

func (s *MailService) GetMessageDetail(accessibleBoxIDs []uint64, messageID uint64, markRead bool) (*models.MailMessage, error) {
	var msg models.MailMessage
	if err := s.db.Preload("Mailbox").Preload("Attachments").Preload("Labels").
		Where("id = ? AND mailbox_id IN ?", messageID, accessibleBoxIDs).
		First(&msg).Error; err != nil {
		return nil, errors.New("message not found or unauthorized")
	}

	if markRead && !msg.IsRead {
		msg.IsRead = true
		s.db.Model(&msg).Update("is_read", true)
		s.notifyMailbox(msg.MailboxID, "message_updated", map[string]interface{}{"id": msg.ID, "is_read": true})
	}

	if msg.BodyHTML != nil {
		san := helpers.SanitizeHTML(*msg.BodyHTML)
		msg.BodyHTML = &san
	}

	// Load scoped thread messages
	if msg.ThreadID != nil && *msg.ThreadID > 0 {
		var threadMsgs []models.MailMessage
		tq := s.db.Preload("Mailbox").Preload("Attachments").Preload("Labels").
			Where("thread_id = ? AND mailbox_id IN ?", *msg.ThreadID, accessibleBoxIDs)
		if msg.Folder != models.MailFolderTrash {
			tq = tq.Where("folder <> ?", models.MailFolderTrash)
		}
		if err := tq.Order("sort_at ASC, id ASC").Find(&threadMsgs).Error; err == nil {
			for i := range threadMsgs {
				if threadMsgs[i].BodyHTML != nil {
					san := helpers.SanitizeHTML(*threadMsgs[i].BodyHTML)
					threadMsgs[i].BodyHTML = &san
				}
			}
			msg.ThreadMessages = threadMsgs
		}
	}
	if len(msg.ThreadMessages) == 0 {
		msg.ThreadMessages = []models.MailMessage{msg}
	}
	return &msg, nil
}

func (s *MailService) MoveFolder(accessibleBoxIDs []uint64, messageID uint64, folder string) error {
	var msg models.MailMessage
	if err := s.db.Where("id = ? AND mailbox_id IN ?", messageID, accessibleBoxIDs).First(&msg).Error; err != nil {
		return errors.New("message not found")
	}
	updates := map[string]interface{}{"folder": folder}
	if folder != models.MailFolderInbox {
		updates["snoozed_until"] = nil
	}
	if err := s.db.Model(&msg).Updates(updates).Error; err != nil {
		return err
	}
	s.notifyMailbox(msg.MailboxID, "message_updated", map[string]interface{}{"id": msg.ID, "folder": folder})
	return nil
}

func (s *MailService) SetStar(accessibleBoxIDs []uint64, messageID uint64, starred bool) error {
	var msg models.MailMessage
	if err := s.db.Where("id = ? AND mailbox_id IN ?", messageID, accessibleBoxIDs).First(&msg).Error; err != nil {
		return errors.New("message not found")
	}
	if err := s.db.Model(&msg).Update("is_starred", starred).Error; err != nil {
		return err
	}
	s.notifyMailbox(msg.MailboxID, "message_updated", map[string]interface{}{"id": msg.ID, "is_starred": starred})
	return nil
}

func (s *MailService) SetRead(accessibleBoxIDs []uint64, messageID uint64, isRead bool) error {
	var msg models.MailMessage
	if err := s.db.Where("id = ? AND mailbox_id IN ?", messageID, accessibleBoxIDs).First(&msg).Error; err != nil {
		return errors.New("message not found")
	}
	if err := s.db.Model(&msg).Update("is_read", isRead).Error; err != nil {
		return err
	}
	s.notifyMailbox(msg.MailboxID, "message_updated", map[string]interface{}{"id": msg.ID, "is_read": isRead})
	return nil
}

func (s *MailService) Snooze(accessibleBoxIDs []uint64, messageID uint64, until *time.Time) error {
	var msg models.MailMessage
	if err := s.db.Where("id = ? AND mailbox_id IN ?", messageID, accessibleBoxIDs).First(&msg).Error; err != nil {
		return errors.New("message not found")
	}
	if until != nil && !until.After(time.Now()) {
		return errors.New("snooze time must be in the future")
	}
	if err := s.db.Model(&msg).Update("snoozed_until", until).Error; err != nil {
		return err
	}
	s.notifyMailbox(msg.MailboxID, "message_updated", map[string]interface{}{"id": msg.ID, "snoozed_until": until})
	return nil
}

func (s *MailService) Destroy(accessibleBoxIDs []uint64, messageID uint64) error {
	var msg models.MailMessage
	if err := s.db.Where("id = ? AND mailbox_id IN ?", messageID, accessibleBoxIDs).First(&msg).Error; err != nil {
		return errors.New("message not found")
	}
	if msg.Folder != models.MailFolderTrash && msg.Folder != models.MailFolderDrafts {
		return errors.New("only messages in trash or drafts can be permanently deleted")
	}
	if err := s.db.Delete(&msg).Error; err != nil {
		return err
	}
	s.notifyMailbox(msg.MailboxID, "message_deleted", map[string]interface{}{"id": msg.ID})
	return nil
}
