package services

import (
	"errors"
	"fmt"
	"regexp"
	"strings"

	"gorm.io/gorm"
)

var (
	nonSlugRegex     = regexp.MustCompile(`[^a-z0-9]+`)
	allowedSlugTable = map[string]bool{
		"team_members":  true,
		"ai_models":     true,
		"work_projects": true,
		"publications":  true,
		"categories":    true,
		"tags":          true,
	}
)

type SlugService struct {
	db *gorm.DB
}

func NewSlugService(db *gorm.DB) *SlugService {
	return &SlugService{db: db}
}

func Slugify(text string) string {
	s := strings.ToLower(strings.TrimSpace(text))
	s = nonSlugRegex.ReplaceAllString(s, "-")
	s = strings.Trim(s, "-")
	if s == "" {
		return "item"
	}
	if len(s) > 150 {
		s = strings.Trim(s[:150], "-")
	}
	return s
}

func (s *SlugService) GenerateUniqueSlug(tableName, title string, excludeID *uint64) (string, error) {
	if !allowedSlugTable[tableName] {
		return "", errors.New("slug table not allowlisted")
	}
	base := Slugify(title)
	candidate := base
	for i := 2; i < 500; i++ {
		q := s.db.Table(tableName).Where("slug = ?", candidate)
		if excludeID != nil && *excludeID > 0 {
			q = q.Where("id <> ?", *excludeID)
		}
		var count int64
		if err := q.Count(&count).Error; err != nil {
			return "", err
		}
		if count == 0 {
			return candidate, nil
		}
		candidate = fmt.Sprintf("%s-%d", base, i)
	}
	return "", errors.New("could not generate unique slug")
}
