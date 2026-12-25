package models

import "time"

type Page struct {
	ID        uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	Key       string    `gorm:"type:varchar(60);uniqueIndex;not null" json:"key"`
	Title     string    `gorm:"type:varchar(120);not null" json:"title"`
	IsActive  bool      `gorm:"not null;default:true;index" json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	Sections   []PageSection `gorm:"foreignKey:PageID" json:"sections,omitempty"`
	SEOSetting *SEOSetting   `gorm:"foreignKey:PageKey;references:Key" json:"seo_setting,omitempty"`
}

func (Page) TableName() string { return "pages" }
