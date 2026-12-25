package seeders

import (
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedMemberEducations(db *gorm.DB) error {
	var count int64
	db.Model(&models.MemberEducation{}).Count(&count)
	if count > 0 {
		return nil
	}

	var founder models.TeamMember
	if err := db.Where("slug = ?", "syahrul-haryono").First(&founder).Error; err != nil {
		return nil
	}

	end := 2025
	item := models.MemberEducation{
		MemberID:     founder.ID,
		Institution:  "Institut Teknologi Indonesia",
		Degree:       "Bachelor's Degree",
		FieldOfStudy: "Computer Science & AI Systems",
		StartYear:    2021,
		EndYear:      &end,
		Description:  "Focused on machine learning systems, distributed backends, and human-computer interaction.",
		SortOrder:    1,
	}
	return db.Create(&item).Error
}
