package seeders

import (
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedMemberLinks(db *gorm.DB) error {
	var count int64
	db.Model(&models.MemberLink{}).Count(&count)
	if count > 0 {
		return nil
	}

	var founder models.TeamMember
	if err := db.Where("slug = ?", "syahrul-haryono").First(&founder).Error; err != nil {
		return nil
	}

	links := []models.MemberLink{
		{MemberID: founder.ID, Platform: "github", Label: "GitHub", URL: "https://github.com/Arlchoose-code", SortOrder: 1},
		{MemberID: founder.ID, Platform: "huggingface", Label: "Hugging Face", URL: "https://huggingface.co/Noexelabs", SortOrder: 2},
	}
	for _, l := range links {
		if err := db.Create(&l).Error; err != nil {
			return err
		}
	}
	return nil
}
