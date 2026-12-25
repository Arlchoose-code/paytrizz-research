package services

import (
	"time"

	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

type RevalidateService struct {
	db *gorm.DB
}

func NewRevalidateService(db *gorm.DB) *RevalidateService {
	return &RevalidateService{db: db}
}

func (s *RevalidateService) QueueTag(tag string, path *string) {
	if tag == "" {
		return
	}
	job := models.RevalidationJob{
		Tag:           tag,
		Path:          path,
		Status:        models.RevalidationPending,
		Attempts:      0,
		NextAttemptAt: time.Now(),
	}
	_ = s.db.Create(&job).Error
}
