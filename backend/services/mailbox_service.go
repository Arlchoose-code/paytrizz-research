package services

import (
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

var (
	localPartRegex = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])$`)
)

type MailboxService struct {
	db         *gorm.DB
	logService *MailLogService
}

func NewMailboxService(db *gorm.DB, logService *MailLogService) *MailboxService {
	return &MailboxService{db: db, logService: logService}
}

func (s *MailboxService) mailDomain() string {
	if config.AppConfig != nil && config.AppConfig.MailDomain != "" {
		return config.AppConfig.MailDomain
	}
	return "paytrizz.com"
}

func (s *MailboxService) getIntSetting(key string, fallback int) int {
	var st models.SiteSetting
	if err := s.db.Where("`key` = ?", key).First(&st).Error; err != nil {
		return fallback
	}
	n, err := strconv.Atoi(helpers.CleanJSONString(st.Value))
	if err != nil || n < 1 {
		return fallback
	}
	return n
}

func (s *MailboxService) ValidateLocalPart(localPart string) (string, error) {
	clean := strings.ToLower(strings.TrimSpace(localPart))
	if !localPartRegex.MatchString(clean) {
		return "", errors.New("mailbox name must be 3-32 lowercase characters (letters, digits, '.', '-', '_')")
	}
	if strings.Contains(clean, "..") {
		return "", errors.New("mailbox name cannot contain consecutive dots")
	}
	return clean, nil
}

func (s *MailboxService) AccessibleMailboxes(userID uint64, isAdmin bool) ([]models.Mailbox, error) {
	var boxes []models.Mailbox
	q := s.db.Where("status = ?", models.MailboxStatusActive)
	if isAdmin {
		q = q.Where("owner_type = ?", models.MailboxOwnerCompany)
	} else {
		q = q.Where("owner_type = ? AND user_id = ?", models.MailboxOwnerMember, userID)
	}
	if err := q.Order("is_default DESC, id ASC").Find(&boxes).Error; err != nil {
		return nil, err
	}
	return boxes, nil
}

func (s *MailboxService) AccessibleMailboxIDs(userID uint64, isAdmin bool) ([]uint64, error) {
	boxes, err := s.AccessibleMailboxes(userID, isAdmin)
	if err != nil {
		return nil, err
	}
	ids := make([]uint64, len(boxes))
	for i, b := range boxes {
		ids[i] = b.ID
	}
	return ids, nil
}

func (s *MailboxService) CreateMailbox(actorID uint64, ownerType string, ownerUserID *uint64, localPart, displayName, color string, isDefault bool, ip, ua string) (*models.Mailbox, error) {
	clean, err := s.ValidateLocalPart(localPart)
	if err != nil {
		return nil, err
	}
	if color == "" {
		color = "#FCCF00"
	}

	// Enforce reserved names for member mailboxes
	if ownerType == models.MailboxOwnerMember {
		var reserved models.ReservedMailName
		if err := s.db.Where("local_part = ?", clean).First(&reserved).Error; err == nil {
			return nil, fmt.Errorf("'%s' is a reserved company address", clean)
		}
		if ownerUserID == nil {
			return nil, errors.New("owner user ID is required for member mailbox")
		}
		maxBoxes := s.getIntSetting("mail_max_mailboxes_per_member", 2)
		var count int64
		s.db.Model(&models.Mailbox{}).
			Where("owner_type = ? AND user_id = ? AND status = ?", models.MailboxOwnerMember, *ownerUserID, models.MailboxStatusActive).
			Count(&count)
		if int(count) >= maxBoxes {
			return nil, fmt.Errorf("mailbox quota reached (maximum %d active mailboxes per member)", maxBoxes)
		}
	}

	address := clean + "@" + s.mailDomain()
	var existing models.Mailbox
	var reclaimableID uint64
	if err := s.db.Where("address = ?", address).First(&existing).Error; err == nil {
		if existing.Status == models.MailboxStatusDeleted && existing.PurgeAfter != nil && time.Now().Before(*existing.PurgeAfter) {
			return nil, errors.New("this address is currently quarantined during the retention period")
		}
		if existing.Status == models.MailboxStatusDeleted {
			reclaimableID = existing.ID
		} else {
			return nil, errors.New("this email address is already taken")
		}
	}

	var box models.Mailbox
	err = s.db.Transaction(func(tx *gorm.DB) error {
		if reclaimableID != 0 {
			if err := tx.Delete(&models.Mailbox{}, reclaimableID).Error; err != nil {
				return err
			}
		}
		// Auto-mark first active mailbox as default
		if !isDefault {
			var activeCount int64
			q := tx.Model(&models.Mailbox{}).Where("owner_type = ? AND status = ?", ownerType, models.MailboxStatusActive)
			if ownerUserID != nil {
				q = q.Where("user_id = ?", *ownerUserID)
			}
			q.Count(&activeCount)
			if activeCount == 0 {
				isDefault = true
			}
		}
		if isDefault {
			q := tx.Model(&models.Mailbox{}).Where("owner_type = ? AND status = ?", ownerType, models.MailboxStatusActive)
			if ownerUserID != nil {
				q = q.Where("user_id = ?", *ownerUserID)
			}
			_ = q.Update("is_default", false).Error
		}
		box = models.Mailbox{
			OwnerType:   ownerType,
			UserID:      ownerUserID,
			LocalPart:   clean,
			Address:     address,
			DisplayName: helpers.StripCRLF(displayName),
			Color:       color,
			IsDefault:   isDefault,
			Status:      models.MailboxStatusActive,
		}
		return tx.Create(&box).Error
	})
	if err != nil {
		return nil, err
	}

	s.logService.Record(&actorID, &box.ID, box.Address, "created_mailbox", map[string]interface{}{"owner_type": ownerType}, ip, ua)
	return &box, nil
}

func (s *MailboxService) UpdateMailbox(actorID uint64, isAdmin bool, id uint64, displayName, signatureHTML, color *string, isDefault *bool) (*models.Mailbox, error) {
	var box models.Mailbox
	if err := s.db.First(&box, id).Error; err != nil {
		return nil, errors.New("mailbox not found")
	}
	if !s.canManage(actorID, isAdmin, &box) {
		return nil, errors.New("unauthorized to update this mailbox")
	}

	err := s.db.Transaction(func(tx *gorm.DB) error {
		if displayName != nil {
			box.DisplayName = helpers.StripCRLF(*displayName)
		}
		if signatureHTML != nil {
			box.SignatureHTML = helpers.SanitizeHTML(*signatureHTML)
		}
		if color != nil {
			box.Color = *color
		}
		if isDefault != nil && *isDefault {
			q := tx.Model(&models.Mailbox{}).Where("owner_type = ? AND status = ?", box.OwnerType, models.MailboxStatusActive)
			if box.UserID != nil {
				q = q.Where("user_id = ?", *box.UserID)
			}
			_ = q.Update("is_default", false).Error
			box.IsDefault = true
		}
		return tx.Save(&box).Error
	})
	if err != nil {
		return nil, err
	}
	return &box, nil
}

func (s *MailboxService) UpdateMailboxAutoReply(actorID uint64, isAdmin bool, id uint64, enabled *bool, subject, body *string, startAt, endAt *time.Time) (*models.Mailbox, error) {
	var box models.Mailbox
	if err := s.db.First(&box, id).Error; err != nil {
		return nil, errors.New("mailbox not found")
	}
	if !s.canManage(actorID, isAdmin, &box) {
		return nil, errors.New("unauthorized to update this mailbox")
	}
	if enabled != nil {
		box.AutoReplyEnabled = *enabled
	}
	if subject != nil {
		box.AutoReplySubject = helpers.StripCRLF(*subject)
	}
	if body != nil {
		box.AutoReplyBody = strings.TrimSpace(*body)
	}
	box.AutoReplyStartAt = startAt
	box.AutoReplyEndAt = endAt
	if err := s.db.Save(&box).Error; err != nil {
		return nil, err
	}
	return &box, nil
}

func (s *MailboxService) SoftDeleteMailbox(actorID uint64, isAdmin bool, id uint64, ip, ua string) error {
	var box models.Mailbox
	if err := s.db.First(&box, id).Error; err != nil {
		return errors.New("mailbox not found")
	}
	if !s.canManage(actorID, isAdmin, &box) {
		return errors.New("unauthorized to delete this mailbox")
	}
	if box.IsDefault {
		return errors.New("cannot delete the default mailbox; set another mailbox as default first")
	}
	days := s.getIntSetting("mail_deleted_retention_days", 30)
	now := time.Now()
	purge := now.Add(time.Duration(days) * 24 * time.Hour)
	if err := s.db.Model(&box).Updates(map[string]interface{}{
		"status":      models.MailboxStatusDeleted,
		"deleted_at":  now,
		"purge_after": purge,
	}).Error; err != nil {
		return err
	}
	s.logService.Record(&actorID, &box.ID, box.Address, "deleted_mailbox", map[string]interface{}{"retention_days": days}, ip, ua)
	return nil
}

func (s *MailboxService) RestoreMailbox(actorID uint64, isAdmin bool, id uint64, ip, ua string) (*models.Mailbox, error) {
	var box models.Mailbox
	if err := s.db.First(&box, id).Error; err != nil {
		return nil, errors.New("mailbox not found")
	}
	if !s.canManage(actorID, isAdmin, &box) {
		return nil, errors.New("unauthorized to restore this mailbox")
	}
	if box.Status != models.MailboxStatusDeleted {
		return &box, nil
	}
	if box.PurgeAfter != nil && time.Now().After(*box.PurgeAfter) {
		return nil, errors.New("retention period has expired; this mailbox can no longer be restored")
	}
	if box.OwnerType == models.MailboxOwnerMember && box.UserID != nil {
		maxBoxes := s.getIntSetting("mail_max_mailboxes_per_member", 2)
		var count int64
		s.db.Model(&models.Mailbox{}).
			Where("owner_type = ? AND user_id = ? AND status = ?", models.MailboxOwnerMember, *box.UserID, models.MailboxStatusActive).
			Count(&count)
		if int(count) >= maxBoxes {
			return nil, fmt.Errorf("mailbox quota reached (maximum %d active mailboxes per member); delete an active mailbox first", maxBoxes)
		}
	}
	if err := s.db.Model(&box).Updates(map[string]interface{}{
		"status":      models.MailboxStatusActive,
		"deleted_at":  nil,
		"purge_after": nil,
	}).Error; err != nil {
		return nil, err
	}
	box.Status = models.MailboxStatusActive
	s.logService.Record(&actorID, &box.ID, box.Address, "restored_mailbox", nil, ip, ua)
	return &box, nil
}

func (s *MailboxService) canManage(actorID uint64, isAdmin bool, box *models.Mailbox) bool {
	if isAdmin && box.OwnerType == models.MailboxOwnerCompany {
		return true
	}
	if !isAdmin && box.OwnerType == models.MailboxOwnerMember && box.UserID != nil && *box.UserID == actorID {
		return true
	}
	return false
}
