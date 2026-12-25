package seeders

import (
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedSocialLinks(db *gorm.DB) error {
	var count int64
	db.Model(&models.SocialLink{}).Count(&count)
	if count > 0 {
		return nil
	}

	items := []models.SocialLink{
		{Platform: "github", Label: "GitHub", IconName: "Github", URL: "https://github.com/Arlchoose-code", SortOrder: 1, IsActive: true},
		{Platform: "huggingface", Label: "Hugging Face", IconName: "Cpu", URL: "https://huggingface.co/Noexelabs", SortOrder: 2, IsActive: true},
		{Platform: "x", Label: "X", IconName: "AtSign", URL: "https://x.com", SortOrder: 3, IsActive: true},
	}

	for _, item := range items {
		if err := db.Create(&item).Error; err != nil {
			return err
		}
	}
	return nil
}
