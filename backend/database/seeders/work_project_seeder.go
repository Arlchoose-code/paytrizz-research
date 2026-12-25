package seeders

import (
	"errors"
	"paytrizz-research-backend/models"
	"time"

	"gorm.io/gorm"
)

func SeedWorkProjects(db *gorm.DB) error {
	var existing models.WorkProject
	if err := db.Where("slug = ?", "academy-prometheus").First(&existing).Error; err == nil {
		return nil
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}

	var admin models.User
	if err := db.Where("role = ?", models.RoleAdmin).First(&admin).Error; err != nil {
		return nil
	}
	var cat models.Category
	db.Where("scope = ? AND slug = ?", "work", "fullstack-platform").First(&cat)
	var catID *uint64
	if cat.ID > 0 {
		catID = &cat.ID
	}

	now := time.Now()
	started := time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC)
	completed := time.Date(2026, 6, 15, 0, 0, 0, 0, time.UTC)

	p := models.WorkProject{
		Slug:        "academy-prometheus",
		Title:       "Academy Prometheus",
		Excerpt:     "End-to-end fullstack learning and education platform engineered for fast navigation, clear course discovery, and reliable content management.",
		Content:     "<h2>Platform Architecture</h2><p>We designed and built the web platform for <strong>Academy Prometheus</strong>, combining a fast public curriculum experience with a streamlined administrative workflow for managing lessons, schedules, and student inquiries.</p><h2>Key Engineering Highlights</h2><ol><li>Responsive mobile-first landing pages and structured program discovery</li><li>Clean CMS workflow allowing non-technical educators to update announcements quickly</li><li>Performance-tuned assets, semantic SEO metadata, and hardened production deployment</li></ol>",
		CategoryID:  catID,
		ClientName:  "Academy Prometheus",
		ProjectURL:  "https://academyprometheus.com",
		StartedAt:   &started,
		CompletedAt: &completed,
		IsCaseStudy: true,
		Challenge:   "Deliver an authoritative, mobile-friendly education platform that loads quickly across Indonesian networks while keeping content updates simple for staff.",
		Solution:    "Architected a modular fullstack platform with structured data modeling, clean component hierarchy, and automated deployment pipelines.",
		Result:      "Launched smoothly in production with clear course onboarding, consistent mobile usability, and fast page performance.",
		IsFeatured:  true,
		Status:      "published",
		CreatedBy:   admin.ID,
		PublishedAt: &now,
	}
	if err := db.Create(&p).Error; err != nil {
		return err
	}

	var founder, eng models.TeamMember
	if err := db.Where("slug = ?", "syahrul-haryono").First(&founder).Error; err == nil {
		db.Create(&models.WorkProjectContributor{ProjectID: p.ID, MemberID: founder.ID, RoleLabel: "Principal Architect", SortOrder: 1})
	}
	if err := db.Where("slug = ?", "raka-pratama").First(&eng).Error; err == nil {
		db.Create(&models.WorkProjectContributor{ProjectID: p.ID, MemberID: eng.ID, RoleLabel: "Fullstack Engineer", SortOrder: 2})
	}

	var tags []models.Tag
	db.Where("slug IN ?", []string{"go", "next-js", "typescript", "mysql", "education"}).Find(&tags)
	for _, t := range tags {
		db.Create(&models.WorkProjectTag{ProjectID: p.ID, TagID: t.ID})
	}
	return nil
}
