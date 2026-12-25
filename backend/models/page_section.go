package models

import (
	"time"

	"gorm.io/datatypes"
)

type PageSection struct {
	ID          uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	PageID      uint64         `gorm:"not null;index" json:"page_id"`
	Key         string         `gorm:"type:varchar(80);not null" json:"key"`
	Type        string         `gorm:"type:varchar(40);not null" json:"type"`
	Title       string         `gorm:"type:varchar(160)" json:"title"`
	ContentJSON datatypes.JSON `gorm:"type:json" json:"content_json"`
	SortOrder   int            `gorm:"not null;default:0" json:"sort_order"`
	IsActive    bool           `gorm:"not null;default:true" json:"is_active"`
	CreatedAt   time.Time      `json:"created_at"`
	UpdatedAt   time.Time      `json:"updated_at"`

	Page *Page `gorm:"foreignKey:PageID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (PageSection) TableName() string { return "page_sections" }
