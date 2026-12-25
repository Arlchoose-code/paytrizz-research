package services

import (
	"log"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

type NotificationService struct {
	db *gorm.DB
}

func NewNotificationService(db *gorm.DB) *NotificationService {
	return &NotificationService{db: db}
}

func (s *NotificationService) NotifyUser(userID uint64, typ, title, body, linkURL string) {
	if s == nil || s.db == nil || userID == 0 {
		return
	}
	rec := models.Notification{
		UserID:  userID,
		Type:    typ,
		Title:   helpers.TruncateRunes(helpers.StripCRLF(title), 175),
		Body:    helpers.TruncateRunes(body, 490),
		LinkURL: helpers.StripCRLF(linkURL),
		IsRead:  false,
	}
	if err := s.db.Create(&rec).Error; err != nil {
		log.Printf("[NotificationService] failed to notify user %d: %v", userID, err)
	}
}

func (s *NotificationService) NotifyAdmins(typ, title, body, linkURL string) {
	if s == nil || s.db == nil {
		return
	}
	var adminIDs []uint64
	if err := s.db.Model(&models.User{}).
		Where("role = ? AND is_active = ?", models.RoleAdmin, true).
		Pluck("id", &adminIDs).Error; err != nil {
		return
	}
	for _, id := range adminIDs {
		s.NotifyUser(id, typ, title, body, linkURL)
	}
}
