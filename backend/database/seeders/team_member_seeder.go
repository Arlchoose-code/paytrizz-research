package seeders

import (
	"errors"
	"log"
	"paytrizz-research-backend/config"
	"paytrizz-research-backend/models"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func SeedTeamMembers(db *gorm.DB) error {
	domain := "paytrizz.com"
	if config.AppConfig != nil && config.AppConfig.MailDomain != "" {
		domain = config.AppConfig.MailDomain
	}

	members := []struct {
		Email       string
		Password    string
		Role        models.UserRole
		Name        string
		Slug        string
		RoleTitle   string
		FocusArea   string
		Bio         string
		Skills      models.StringList
		Location    string
		MailboxLoc  string
		IsFeatured  bool
		MustChange  bool
		SortOrder   int
	}{
		{
			Email:      "syahril.demo@paytrizz.com",
			Password:   "MemberResearch2026!",
			Role:       models.RoleMember,
			Name:       "Syahrul Haryono",
			Slug:       "syahrul-haryono",
			RoleTitle:  "Founder & Lead Researcher",
			FocusArea:  "AI Models · Systems Architecture · Fullstack",
			Bio:        "Leading PayTrizz Research across compact language model development and resilient fullstack web platforms. Focused on turning research artifacts into practical tools people can run anywhere.",
			Skills:     models.StringList{"Go", "Next.js", "TypeScript", "LLM Fine-Tuning", "System Architecture", "MySQL", "AWS SES"},
			Location:   "Jakarta, Indonesia",
			MailboxLoc: "syahrul",
			IsFeatured: true,
			MustChange: false,
			SortOrder:  1,
		},
		{
			Email:      "nadia.demo@paytrizz.com",
			Password:   "MemberResearch2026!",
			Role:       models.RoleMember,
			Name:       "Nadia Kusuma",
			Slug:       "nadia-kusuma",
			RoleTitle:  "Research Engineer",
			FocusArea:  "Model Evaluation · Quantization · Inference",
			Bio:        "Designs reproducible benchmark harnesses and post-training quantization pipelines for resource-constrained deployment.",
			Skills:     models.StringList{"Python", "PyTorch", "GGUF Quantization", "Evaluation Design", "NLP"},
			Location:   "Bandung, Indonesia",
			MailboxLoc: "nadia",
			IsFeatured: true,
			MustChange: true,
			SortOrder:  2,
		},
		{
			Email:      "raka.demo@paytrizz.com",
			Password:   "MemberResearch2026!",
			Role:       models.RoleMember,
			Name:       "Raka Pratama",
			Slug:       "raka-pratama",
			RoleTitle:  "Applied Fullstack Engineer",
			FocusArea:  "Go · Next.js · Distributed Web Systems",
			Bio:        "Builds production web platforms, editorial systems, and high-reliability APIs for clients and internal lab releases.",
			Skills:     models.StringList{"Go", "React", "Next.js", "Tailwind CSS", "Docker", "REST APIs"},
			Location:   "Yogyakarta, Indonesia",
			MailboxLoc: "raka",
			IsFeatured: true,
			MustChange: true,
			SortOrder:  3,
		},
	}

	for _, m := range members {
		var u models.User
		err := db.Where("email = ?", m.Email).First(&u).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			hash, herr := bcrypt.GenerateFromPassword([]byte(m.Password), 12)
			if herr != nil {
				return herr
			}
			u = models.User{
				Role:               m.Role,
				Name:               m.Name,
				Email:              m.Email,
				PasswordHash:       string(hash),
				IsActive:           true,
				MustChangePassword: m.MustChange,
			}
			if cerr := db.Create(&u).Error; cerr != nil {
				return cerr
			}
		} else if err != nil {
			return err
		}

		var tm models.TeamMember
		if err := db.Where("user_id = ?", u.ID).First(&tm).Error; errors.Is(err, gorm.ErrRecordNotFound) {
			tm = models.TeamMember{
				UserID:      u.ID,
				Slug:        m.Slug,
				Name:        m.Name,
				RoleTitle:   m.RoleTitle,
				FocusArea:   m.FocusArea,
				Bio:         m.Bio,
				Skills:      m.Skills,
				Location:    m.Location,
				IsPublished: true,
				IsFeatured:  m.IsFeatured,
				SortOrder:   m.SortOrder,
			}
			if cerr := db.Create(&tm).Error; cerr != nil {
				return cerr
			}
		}

		addr := m.MailboxLoc + "@" + domain
		var box models.Mailbox
		if err := db.Where("address = ?", addr).First(&box).Error; errors.Is(err, gorm.ErrRecordNotFound) {
			box = models.Mailbox{
				OwnerType:   models.MailboxOwnerMember,
				UserID:      &u.ID,
				LocalPart:   m.MailboxLoc,
				Address:     addr,
				DisplayName: m.Name,
				Color:       "#FCCF00",
				IsDefault:   true,
				Status:      models.MailboxStatusActive,
			}
			if cerr := db.Create(&box).Error; cerr != nil {
				log.Printf("[Seeder] Demo mailbox skipped for %s: %v", addr, cerr)
			}
		}
	}
	return nil
}
