package seeders

import (
	"errors"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

func SeedReservedMailNames(db *gorm.DB) error {
	reserved := []struct {
		LocalPart string
		Reason    string
	}{
		{"admin", "Company operations mailbox"},
		{"administrator", "Reserved system alias"},
		{"hello", "Company general mailbox"},
		{"research", "Company research mailbox"},
		{"contact", "Company contact mailbox"},
		{"support", "Reserved support alias"},
		{"billing", "Reserved finance alias"},
		{"finance", "Reserved finance alias"},
		{"security", "Reserved security alias"},
		{"abuse", "RFC 2142 required alias"},
		{"postmaster", "RFC 5321 required alias"},
		{"noreply", "System dispatch address (non-interactive)"},
		{"no-reply", "System dispatch address"},
		{"leads", "Optional inquiry alert mailbox"},
		{"press", "Reserved press alias"},
		{"legal", "Reserved legal alias"},
		{"hr", "Reserved people alias"},
		{"careers", "Reserved recruiting alias"},
		{"root", "Reserved system alias"},
		{"ceo", "Reserved leadership alias"},
		{"founder", "Reserved leadership alias"},
		{"webmaster", "Reserved webmaster alias"},
	}

	for _, r := range reserved {
		var existing models.ReservedMailName
		err := db.Where("local_part = ?", r.LocalPart).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err := db.Create(&models.ReservedMailName{LocalPart: r.LocalPart, Reason: r.Reason}).Error; err != nil {
			return err
		}
	}
	return nil
}
