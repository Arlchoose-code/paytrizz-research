package seeders

import (
	"encoding/json"
	"errors"
	"paytrizz-research-backend/config"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedSiteSettings(db *gorm.DB) error {
	siteURL := "https://paytrizz.com"
	mailDomain := "paytrizz.com"
	if config.AppConfig != nil {
		if config.AppConfig.FrontendURL != "" {
			siteURL = config.AppConfig.FrontendURL
		}
		if config.AppConfig.MailDomain != "" {
			mailDomain = config.AppConfig.MailDomain
		}
	}

	items := []struct {
		Group    string
		Key      string
		Value    interface{}
		Type     string
		IsPublic bool
	}{
		// General & Brand
		{"general", "site_name", "PayTrizz Research", "string", true},
		{"general", "site_tagline", "AI Research & Applied Engineering Lab", "string", true},
		{"general", "site_description", "Independent AI research lab building efficient open models and production-grade software systems.", "string", true},
		{"general", "site_url", siteURL, "string", true},
		{"general", "title_separator", " | ", "string", true},
		{"general", "meta_keywords", "ai research, open models, applied engineering, machine learning, fullstack systems, paytrizz", "string", true},
		{"general", "footer_copyright", "PayTrizz Research. All rights reserved.", "string", true},
		{"general", "logo_url", "", "string", true},
		{"general", "logo_dark_url", "", "string", true},
		{"general", "favicon_url", "", "string", true},
		{"general", "contact_email", "hello@" + mailDomain, "string", true},
		{"general", "contact_phone", "", "string", true},
		{"general", "contact_address", "Jakarta, Indonesia", "string", true},

		// Features (default OFF per boilerplate §3.5)
		{"features", "feature_turnstile", false, "boolean", true},
		{"features", "maintenance_mode", false, "boolean", true},

		// Notifications (decoupled from company webmail!)
		{"notifications", "notify_admin_on_inquiry", false, "boolean", false},
		{"notifications", "inquiry_notification_email", "", "string", false},

		// SEO & Robots toggles (strictly toggle-based per boilerplate §3.5)
		{"seo", "og_default_image", "", "string", true},
		{"seo", "robots_allow_ai_crawler", true, "boolean", true},
		{"seo", "robots_index_models", true, "boolean", true},
		{"seo", "robots_index_work", true, "boolean", true},
		{"seo", "robots_index_research", true, "boolean", true},
		{"seo", "robots_index_newsroom", true, "boolean", true},
		{"seo", "robots_index_team", true, "boolean", true},

		// Mail policies (enforced by backend; no hourly cap for internal webmail)
		{"mail", "mail_max_mailboxes_per_member", 2, "number", false},
		{"mail", "mail_deleted_retention_days", 30, "number", false},
	}

	for _, it := range items {
		var existing models.SiteSetting
		err := db.Where("`key` = ?", it.Key).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		raw, err := json.Marshal(it.Value)
		if err != nil {
			return err
		}
		rec := models.SiteSetting{
			Group:    it.Group,
			Key:      it.Key,
			Value:    string(raw),
			Type:     it.Type,
			IsPublic: it.IsPublic,
		}
		if err := db.Create(&rec).Error; err != nil {
			return err
		}
	}
	return nil
}
