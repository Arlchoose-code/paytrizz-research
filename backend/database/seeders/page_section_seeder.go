package seeders

import (
	"encoding/json"
	"errors"
	"paytrizz-research-backend/models"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func SeedPageSections(db *gorm.DB) error {
	sectionsByPage := map[string][]struct {
		Key     string
		Type    string
		Title   string
		Content map[string]interface{}
	}{
		"home": {
			{
				Key:   "hero",
				Type:  "hero",
				Title: "Hero",
				Content: map[string]interface{}{
					"eyebrow":         "AI RESEARCH & APPLIED ENGINEERING",
					"headline":        "Open models and resilient systems built to ship.",
					"subheadline":     "We research compact frontier models and engineer production software platforms for teams that value rigor.",
					"primary_cta":     "Explore Models",
					"primary_cta_url": "/models",
				},
			},
			{
				Key:   "manifesto",
				Type:  "manifesto",
				Title: "Manifesto",
				Content: map[string]interface{}{
					"eyebrow": "OUR THESIS",
					"body":    "Intelligence is becoming the most important layer of modern software, yet great research means little unless it survives real users, constrained hardware, and production traffic.",
					"pull":    "We publish what we learn, release what we train, and engineer what we ship.",
				},
			},
			{
				Key:   "cta",
				Type:  "cta",
				Title: "Collaborate Banner",
				Content: map[string]interface{}{
					"eyebrow":     "COLLABORATE",
					"headline":    "Build with PayTrizz Research.",
					"description": "From custom model evaluation to fullstack web platforms, talk directly with our researchers and engineers.",
					"cta_label":   "Start a Conversation",
					"cta_url":     "/contact",
				},
			},
		},
		"about": {
			{
				Key:   "hero",
				Type:  "hero",
				Title: "About Hero",
				Content: map[string]interface{}{
					"eyebrow":     "ABOUT THE LAB",
					"headline":    "Two disciplines, one engineering standard.",
					"description": "PayTrizz Research pairs independent machine learning research with hands-on product engineering.",
				},
			},
			{
				Key:   "body",
				Type:  "richtext",
				Title: "Lab Philosophy & Collaboration",
				Content: map[string]interface{}{
					"body": "<h2>Research That Runs Everywhere</h2><p>We focus on practical model compression, reasoning evaluation, and reproducible open tooling that runs cleanly on everyday hardware.</p><h2>Work With Our Lab</h2><p>Alongside open research, our core engineers partner with organizations to design and ship fullstack web platforms, internal tools, and AI-powered products.</p><ul><li>Applied AI prototyping and model fine-tuning</li><li>Fullstack web architecture (Go, Next.js, MySQL/PostgreSQL)</li><li>Technical audits, performance optimization, and deployment</li></ul>",
				},
			},
		},
		"privacy": {
			{
				Key:   "content",
				Type:  "richtext",
				Title: "Privacy Policy",
				Content: map[string]interface{}{
					"body": "<h2>1. Information We Collect</h2><p>When you submit an inquiry or subscribe to release updates, we collect your name, email address, and message details solely to respond to your request.</p><h2>2. How We Use Information</h2><ul><li>Responding to research collaboration and engineering inquiries</li><li>Sending release announcements to active newsletter subscribers</li><li>Maintaining security, abuse prevention, and audit logs</li></ul><h2>3. Data Protection & Contact</h2><p>We never sell personal data. To request removal of your inquiry or newsletter record, contact hello@paytrizz.com.</p>",
				},
			},
		},
		"terms": {
			{
				Key:   "content",
				Type:  "richtext",
				Title: "Terms of Service",
				Content: map[string]interface{}{
					"body": "<h2>1. Open Models & Research Artifacts</h2><p>Each model, repository, and paper published by PayTrizz Research is governed by the license specified on its release page.</p><h2>2. Engineering Engagements</h2><p>Applied software engagements follow mutually agreed technical scopes, milestones, and deliverables.</p><h2>3. Acceptable Use</h2><p>You agree not to abuse our contact endpoints, webmail infrastructure, or published APIs.</p>",
				},
			},
		},
	}

	for pageKey, secs := range sectionsByPage {
		var page models.Page
		if err := db.Where("`key` = ?", pageKey).First(&page).Error; err != nil {
			continue
		}
		for i, s := range secs {
			var existing models.PageSection
			err := db.Where("page_id = ? AND `key` = ?", page.ID, s.Key).First(&existing).Error
			if err == nil {
				continue
			}
			if !errors.Is(err, gorm.ErrRecordNotFound) {
				return err
			}
			b, _ := json.Marshal(s.Content)
			sec := models.PageSection{
				PageID:      page.ID,
				Key:         s.Key,
				Type:        s.Type,
				Title:       s.Title,
				ContentJSON: datatypes.JSON(b),
				SortOrder:   i,
				IsActive:    true,
			}
			if err := db.Create(&sec).Error; err != nil {
				return err
			}
		}
	}
	return nil
}
