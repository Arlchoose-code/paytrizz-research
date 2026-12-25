package models

import "time"

type SEOSetting struct {
	ID          uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	PageKey     string    `gorm:"type:varchar(60);uniqueIndex;not null" json:"page_key"`
	Title       string    `gorm:"type:varchar(120);not null" json:"title"`
	Description string    `gorm:"type:varchar(320)" json:"description"`
	OGMediaID   *uint64   `gorm:"index" json:"og_media_id"`
	RobotsIndex bool      `gorm:"not null;default:true" json:"robots_index"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`

	OGMedia *Media `gorm:"foreignKey:OGMediaID;constraint:OnDelete:SET NULL;" json:"og_media,omitempty"`
}

func (SEOSetting) TableName() string { return "seo_settings" }
