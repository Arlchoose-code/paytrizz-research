package seeders

import (
	"errors"
	"log"
	"paytrizz-research-backend/config"
	"paytrizz-research-backend/models"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func SeedUsers(db *gorm.DB) error {
	cfg := config.AppConfig
	if cfg == nil {
		return nil
	}

	var existing models.User
	err := db.Where("email = ?", cfg.SeedAdminEmail).First(&existing).Error
	if err == nil {
		return nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}

	password := cfg.SeedAdminPassword
	if password == "" {
		if cfg.IsProduction() {
			log.Println("[Seeder] SEED_ADMIN_PASSWORD not set in production; skipping default admin creation")
			return nil
		}
		password = "AdminResearch2026!"
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return err
	}

	admin := models.User{
		Role:               models.RoleAdmin,
		Name:               "PayTrizz Admin",
		Email:              cfg.SeedAdminEmail,
		PasswordHash:       string(hash),
		IsActive:           true,
		MustChangePassword: cfg.IsProduction(),
	}
	if err := db.Create(&admin).Error; err != nil {
		return err
	}
	log.Printf("[Seeder] Created initial admin user: %s", admin.Email)
	return nil
}
