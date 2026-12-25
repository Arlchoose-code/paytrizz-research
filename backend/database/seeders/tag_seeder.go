package seeders

import (
	"errors"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedTags(db *gorm.DB) error {
	items := []models.Tag{
		{Name: "LLM", Slug: "llm"},
		{Name: "Quantization", Slug: "quantization"},
		{Name: "GGUF", Slug: "gguf"},
		{Name: "Go", Slug: "go"},
		{Name: "Next.js", Slug: "next-js"},
		{Name: "MySQL", Slug: "mysql"},
		{Name: "TypeScript", Slug: "typescript"},
		{Name: "AWS SES", Slug: "aws-ses"},
		{Name: "Education", Slug: "education"},
	}

	for _, t := range items {
		var existing models.Tag
		err := db.Where("slug = ?", t.Slug).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err := db.Create(&t).Error; err != nil {
			return err
		}
	}
	return nil
}
