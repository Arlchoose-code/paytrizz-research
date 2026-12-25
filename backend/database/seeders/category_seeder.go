package seeders

import (
	"errors"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedCategories(db *gorm.DB) error {
	items := []models.Category{
		{Scope: "model", Name: "Reasoning LLM", Slug: "reasoning-llm", SortOrder: 1},
		{Scope: "model", Name: "Speech & Audio", Slug: "speech-audio", SortOrder: 2},
		{Scope: "model", Name: "Developer Tools", Slug: "developer-tools", SortOrder: 3},
		{Scope: "work", Name: "Fullstack Platform", Slug: "fullstack-platform", SortOrder: 1},
		{Scope: "work", Name: "Applied AI Product", Slug: "applied-ai-product", SortOrder: 2},
		{Scope: "work", Name: "Design System", Slug: "design-system", SortOrder: 3},
		{Scope: "research", Name: "Compression & Quantization", Slug: "compression-quantization", SortOrder: 1},
		{Scope: "research", Name: "Systems & Inference", Slug: "systems-inference", SortOrder: 2},
		{Scope: "newsroom", Name: "Releases", Slug: "releases", SortOrder: 1},
		{Scope: "newsroom", Name: "Engineering", Slug: "engineering", SortOrder: 2},
	}

	for _, c := range items {
		var existing models.Category
		err := db.Where("scope = ? AND slug = ?", c.Scope, c.Slug).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err := db.Create(&c).Error; err != nil {
			return err
		}
	}
	return nil
}
