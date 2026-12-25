package seeders

import (
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedInquiries(db *gorm.DB) error {
	var count int64
	db.Model(&models.Inquiry{}).Count(&count)
	if count > 0 {
		return nil
	}

	item := models.Inquiry{
		TicketCode: "PRZ-2026-84K2M9",
		Topic:      "research",
		Name:       "Maya Santoso",
		Email:      "maya@example.org",
		Company:    "Nusantara Labs",
		Subject:    "Collaboration on Indonesian Evaluation Benchmarks",
		Message:    "Hello PayTrizz Research team, we read your notes on Noe-1 and would love to collaborate on a shared Indonesian reasoning benchmark.",
		Status:     "new",
		IP:         "127.0.0.1",
		SourceURL:  "http://localhost:3000/contact",
	}
	return db.Create(&item).Error
}
