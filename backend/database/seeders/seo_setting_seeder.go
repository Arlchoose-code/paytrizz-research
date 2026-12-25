package seeders

import (
	"errors"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedSEOSettings(db *gorm.DB) error {
	items := []models.SEOSetting{
		{PageKey: "home", Title: "AI Research & Applied Engineering Lab", Description: "Independent AI research lab building efficient open models and production-grade software systems.", RobotsIndex: true},
		{PageKey: "about", Title: "About Us", Description: "Learn about PayTrizz Research, our research philosophy, and how we collaborate on applied engineering.", RobotsIndex: true},
		{PageKey: "models", Title: "Models", Description: "Explore open-weight AI models, benchmarks, quantization specs, and reproducible inference snippets.", RobotsIndex: true},
		{PageKey: "work", Title: "Applied Work", Description: "Production software platforms, fullstack web applications, and engineering case studies shipped by our lab.", RobotsIndex: true},
		{PageKey: "research", Title: "Research", Description: "Technical reports, evaluations, and architecture notes from PayTrizz Research.", RobotsIndex: true},
		{PageKey: "newsroom", Title: "Newsroom", Description: "Release announcements, engineering insights, and updates from the lab.", RobotsIndex: true},
		{PageKey: "team", Title: "Team", Description: "Meet the researchers and engineers building models and software at PayTrizz Research.", RobotsIndex: true},
		{PageKey: "contact", Title: "Contact", Description: "Reach out for research collaboration, custom AI systems, or fullstack engineering.", RobotsIndex: true},
		{PageKey: "privacy", Title: "Privacy Policy", Description: "How PayTrizz Research collects, uses, and protects your information.", RobotsIndex: true},
		{PageKey: "terms", Title: "Terms of Service", Description: "Terms governing use of PayTrizz Research websites, models, and engagements.", RobotsIndex: true},
	}

	for _, item := range items {
		var existing models.SEOSetting
		err := db.Where("page_key = ?", item.PageKey).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err := db.Create(&item).Error; err != nil {
			return err
		}
	}
	return nil
}
