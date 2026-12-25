package services

import (
	"encoding/json"
	"log"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

type MailLogService struct {
	db *gorm.DB
}

func NewMailLogService(db *gorm.DB) *MailLogService {
	return &MailLogService{db: db}
}

func (s *MailLogService) Record(actorID, mailboxID *uint64, address, event string, meta interface{}, ip, userAgent string) {
	var metaJSON datatypes.JSON
	if meta != nil {
		if b, err := json.Marshal(meta); err == nil {
			metaJSON = datatypes.JSON(b)
		}
	}
	entry := models.MailLog{
		ActorUserID:    actorID,
		MailboxID:      mailboxID,
		MailboxAddress: helpers.StripCRLF(address),
		Event:          event,
		MetaJSON:       metaJSON,
		IP:             ip,
		UserAgent:      helpers.TruncateRunes(userAgent, 480),
		CreatedAt:      time.Now(),
	}
	if err := s.db.Create(&entry).Error; err != nil {
		log.Printf("[MailLogService] Failed to record %s: %v", event, err)
	}
}
