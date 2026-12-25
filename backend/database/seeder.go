package database

import (
	"log"
	"paytrizz-research-backend/config"
	"paytrizz-research-backend/database/seeders"

	"gorm.io/gorm"
)

// RunSeeders executes core idempotent seeders and optional demo seeders
func RunSeeders(db *gorm.DB) error {
	log.Println("[Seeder] Running core idempotent seeders...")

	core := []func(*gorm.DB) error{
		seeders.SeedUsers,
		seeders.SeedSiteSettings,
		seeders.SeedPages,
		seeders.SeedPageSections,
		seeders.SeedSEOSettings,
		seeders.SeedMenuItems,
		seeders.SeedSocialLinks,
		seeders.SeedEmailTemplates,
		seeders.SeedCannedReplies,
		seeders.SeedReservedMailNames,
		seeders.SeedMailboxes,
		seeders.SeedCategories,
		seeders.SeedTags,
	}

	for _, fn := range core {
		if err := fn(db); err != nil {
			return err
		}
	}

	if config.AppConfig != nil && !config.AppConfig.IsProduction() && config.AppConfig.SeedDemoData {
		log.Println("[Seeder] Running development demo seeders...")
		demo := []func(*gorm.DB) error{
			seeders.SeedTeamMembers,
			seeders.SeedMemberExperiences,
			seeders.SeedMemberEducations,
			seeders.SeedMemberLinks,
			seeders.SeedAIModels,
			seeders.SeedWorkProjects,
			seeders.SeedPublications,
			seeders.SeedInquiries,
			seeders.SeedNewsletterSubscribers,
			seeders.SeedMailMessages,
		}
		for _, fn := range demo {
			if err := fn(db); err != nil {
				return err
			}
		}
	}

	log.Println("[Seeder] All seeders completed successfully")
	return nil
}
