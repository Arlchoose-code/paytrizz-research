package seeders

import (
	"errors"
	"paytrizz-research-backend/config"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

// SeedMailboxes creates core company mailboxes ONLY (noreply@ is intentionally excluded as an active inbox).
func SeedMailboxes(db *gorm.DB) error {
	domain := "paytrizz.com"
	if config.AppConfig != nil && config.AppConfig.MailDomain != "" {
		domain = config.AppConfig.MailDomain
	}

	boxes := []models.Mailbox{
		{OwnerType: models.MailboxOwnerCompany, LocalPart: "admin", Address: "admin@" + domain, DisplayName: "PayTrizz Operations", Color: "#FCCF00", IsDefault: true, Status: models.MailboxStatusActive},
		{OwnerType: models.MailboxOwnerCompany, LocalPart: "hello", Address: "hello@" + domain, DisplayName: "PayTrizz Research", Color: "#1D2023", IsDefault: false, Status: models.MailboxStatusActive},
		{OwnerType: models.MailboxOwnerCompany, LocalPart: "research", Address: "research@" + domain, DisplayName: "Research Team", Color: "#2563EB", IsDefault: false, Status: models.MailboxStatusActive},
		{OwnerType: models.MailboxOwnerCompany, LocalPart: "contact", Address: "contact@" + domain, DisplayName: "PayTrizz Contact", Color: "#16A34A", IsDefault: false, Status: models.MailboxStatusActive},
	}

	for _, b := range boxes {
		var existing models.Mailbox
		err := db.Where("address = ?", b.Address).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err := db.Create(&b).Error; err != nil {
			return err
		}
	}
	return nil
}
