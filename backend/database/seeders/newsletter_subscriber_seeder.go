package seeders

import (
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedNewsletterSubscribers(db *gorm.DB) error {
	var count int64
	db.Model(&models.NewsletterSubscriber{}).Count(&count)
	if count > 0 {
		return nil
	}
	item := models.NewsletterSubscriber{
		Email:  "reader@example.org",
		Status: "active",
		Source: "footer",
	}
	return db.Create(&item).Error
}
