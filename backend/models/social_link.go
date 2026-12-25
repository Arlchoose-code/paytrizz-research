package models

import "time"

type SocialLink struct {
	ID        uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	Platform  string    `gorm:"type:varchar(40);not null" json:"platform"`
	Label     string    `gorm:"type:varchar(80);not null" json:"label"`
	IconName  string    `gorm:"type:varchar(40)" json:"icon_name"`
	URL       string    `gorm:"type:varchar(500);not null" json:"url"`
	SortOrder int       `gorm:"not null;default:0" json:"sort_order"`
	IsActive  bool      `gorm:"not null;default:true" json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (SocialLink) TableName() string { return "social_links" }
