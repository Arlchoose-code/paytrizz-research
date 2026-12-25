package seeders

import (
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedCannedReplies(db *gorm.DB) error {
	var count int64
	db.Model(&models.CannedReply{}).Where("scope = ?", models.CannedScopeShared).Count(&count)
	if count > 0 {
		return nil
	}

	items := []models.CannedReply{
		{
			Scope:    models.CannedScopeShared,
			Title:    "Research Collaboration",
			Category: "research",
			Subject:  "Re: Research Collaboration with PayTrizz Research",
			BodyHTML: "<p>Hello,</p><p>Thank you for reaching out regarding research collaboration. We have reviewed your note and would be glad to discuss scope, evaluation datasets, and timelines.</p><p>Could you share a brief problem statement and any relevant repository or preprint links so our researchers can prepare for a short call?</p><p>Best regards,<br>PayTrizz Research</p>",
			BodyText: "Hello,\n\nThank you for reaching out regarding research collaboration. We have reviewed your note and would be glad to discuss scope, evaluation datasets, and timelines.\n\nCould you share a brief problem statement and any relevant repository or preprint links so our researchers can prepare for a short call?\n\nBest regards,\nPayTrizz Research",
		},
		{
			Scope:    models.CannedScopeShared,
			Title:    "Applied Engineering Discovery",
			Category: "engineering",
			Subject:  "Re: Applied Engineering Project Inquiry",
			BodyHTML: "<p>Hello,</p><p>Thanks for getting in touch with PayTrizz Research. We would be happy to explore how our engineering team can help deliver your platform.</p><p>To provide a concrete plan and estimate, please let us know your target launch window, core technical constraints, and preferred communication channel.</p><p>Best regards,<br>PayTrizz Research</p>",
			BodyText: "Hello,\n\nThanks for getting in touch with PayTrizz Research. We would be happy to explore how our engineering team can help deliver your platform.\n\nTo provide a concrete plan and estimate, please let us know your target launch window, core technical constraints, and preferred communication channel.\n\nBest regards,\nPayTrizz Research",
		},
		{
			Scope:    models.CannedScopeShared,
			Title:    "Open Model Support",
			Category: "model",
			Subject:  "Re: Open-Weight Model Question",
			BodyHTML: "<p>Hello,</p><p>Thank you for using our open-weight models. Please share the quantization format, runtime (llama.cpp, Ollama, MLX, or Transformers), and hardware details so we can reproduce your question accurately.</p><p>Best regards,<br>PayTrizz Research</p>",
			BodyText: "Hello,\n\nThank you for using our open-weight models. Please share the quantization format, runtime (llama.cpp, Ollama, MLX, or Transformers), and hardware details so we can reproduce your question accurately.\n\nBest regards,\nPayTrizz Research",
		},
	}

	for i := range items {
		if err := db.Create(&items[i]).Error; err != nil {
			return err
		}
	}
	return nil
}
