package models

import "time"

type PageView struct {
	ID         uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	EntityType string    `gorm:"type:varchar(24);not null;uniqueIndex:idx_pv_day,priority:1" json:"entity_type"`
	EntitySlug string    `gorm:"type:varchar(190);not null;uniqueIndex:idx_pv_day,priority:2" json:"entity_slug"`
	ViewDate   time.Time `gorm:"type:date;not null;uniqueIndex:idx_pv_day,priority:3;index" json:"view_date"`
	Views      uint64    `gorm:"not null;default:0" json:"views"`
}

func (PageView) TableName() string { return "page_views" }
