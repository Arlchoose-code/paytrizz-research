package models

import "time"

type SiteSetting struct {
	ID        uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	Group     string    `gorm:"type:varchar(40);not null;index" json:"group"`
	Key       string    `gorm:"type:varchar(100);uniqueIndex;not null" json:"key"`
	Value     string    `gorm:"type:longtext;not null" json:"value"`
	Type      string    `gorm:"type:varchar(20);not null;default:'string'" json:"type"`
	IsPublic  bool      `gorm:"not null;default:false;index" json:"is_public"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (SiteSetting) TableName() string { return "site_settings" }
