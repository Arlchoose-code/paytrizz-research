package seeders

import (
	"paytrizz-research-backend/models"
	"time"

	"gorm.io/gorm"
)

func SeedMemberExperiences(db *gorm.DB) error {
	var count int64
	db.Model(&models.MemberExperience{}).Count(&count)
	if count > 0 {
		return nil
	}

	var founder models.TeamMember
	if err := db.Where("slug = ?", "syahrul-haryono").First(&founder).Error; err != nil {
		return nil
	}

	start := time.Date(2024, 1, 1, 0, 0, 0, 0, time.UTC)
	items := []models.MemberExperience{
		{
			MemberID:    founder.ID,
			Company:     "PayTrizz Research",
			Position:    "Founder & Lead Researcher",
			Location:    "Jakarta, Indonesia",
			StartDate:   &start,
			IsCurrent:   true,
			Description: "Directing open model releases, evaluation benchmarks, and applied fullstack engineering engagements.",
			SortOrder:   1,
		},
	}
	for _, it := range items {
		if err := db.Create(&it).Error; err != nil {
			return err
		}
	}
	return nil
}
