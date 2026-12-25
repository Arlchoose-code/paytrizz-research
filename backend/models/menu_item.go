package models

import "time"

type MenuItem struct {
	ID         uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	Location   string    `gorm:"type:varchar(20);not null;default:'header';index" json:"location"`
	ParentID   *uint64   `gorm:"index" json:"parent_id"`
	Label      string    `gorm:"type:varchar(80);not null" json:"label"`
	URL        string    `gorm:"type:varchar(500);not null" json:"url"`
	IsExternal bool      `gorm:"not null;default:false" json:"is_external"`
	SortOrder  int       `gorm:"not null;default:0" json:"sort_order"`
	IsActive   bool      `gorm:"not null;default:true" json:"is_active"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`

	Children []MenuItem `gorm:"foreignKey:ParentID;constraint:OnDelete:CASCADE;" json:"children,omitempty"`
}

func (MenuItem) TableName() string { return "menu_items" }
