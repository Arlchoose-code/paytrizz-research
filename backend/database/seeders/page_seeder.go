package seeders

import (
	"errors"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedPages(db *gorm.DB) error {
	pages := []models.Page{
		{Key: "home", Title: "Home", IsActive: true},
		{Key: "about", Title: "About Us", IsActive: true},
		{Key: "models", Title: "Models", IsActive: true},
		{Key: "work", Title: "Applied Work", IsActive: true},
		{Key: "research", Title: "Research", IsActive: true},
		{Key: "newsroom", Title: "Newsroom", IsActive: true},
		{Key: "team", Title: "Team", IsActive: true},
		{Key: "contact", Title: "Contact", IsActive: true},
		{Key: "privacy", Title: "Privacy Policy", IsActive: true},
		{Key: "terms", Title: "Terms of Service", IsActive: true},
	}

	for _, p := range pages {
		var existing models.Page
		err := db.Where("`key` = ?", p.Key).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err := db.Create(&p).Error; err != nil {
			return err
		}
	}
	return nil
}
