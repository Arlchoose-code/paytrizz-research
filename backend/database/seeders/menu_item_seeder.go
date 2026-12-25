package seeders

import (
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedMenuItems(db *gorm.DB) error {
	var count int64
	db.Model(&models.MenuItem{}).Count(&count)
	if count > 0 {
		return nil
	}

	items := []models.MenuItem{
		// Header
		{Location: "header", Label: "Models", URL: "/models", SortOrder: 1, IsActive: true},
		{Location: "header", Label: "Work", URL: "/work", SortOrder: 2, IsActive: true},
		{Location: "header", Label: "Research", URL: "/research", SortOrder: 3, IsActive: true},
		{Location: "header", Label: "Newsroom", URL: "/newsroom", SortOrder: 4, IsActive: true},
		{Location: "header", Label: "Team", URL: "/team", SortOrder: 5, IsActive: true},
		{Location: "header", Label: "About", URL: "/about", SortOrder: 6, IsActive: true},
		// Footer
		{Location: "footer", Label: "Models", URL: "/models", SortOrder: 1, IsActive: true},
		{Location: "footer", Label: "Applied Work", URL: "/work", SortOrder: 2, IsActive: true},
		{Location: "footer", Label: "Research", URL: "/research", SortOrder: 3, IsActive: true},
		{Location: "footer", Label: "Newsroom", URL: "/newsroom", SortOrder: 4, IsActive: true},
		{Location: "footer", Label: "Team", URL: "/team", SortOrder: 5, IsActive: true},
		{Location: "footer", Label: "About", URL: "/about", SortOrder: 6, IsActive: true},
		{Location: "footer", Label: "Contact", URL: "/contact", SortOrder: 7, IsActive: true},
		{Location: "footer", Label: "Privacy Policy", URL: "/privacy", SortOrder: 8, IsActive: true},
		{Location: "footer", Label: "Terms of Service", URL: "/terms", SortOrder: 9, IsActive: true},
	}

	for _, item := range items {
		if err := db.Create(&item).Error; err != nil {
			return err
		}
	}
	return nil
}
