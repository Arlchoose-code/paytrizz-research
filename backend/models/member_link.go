package models

import "time"

type MemberLink struct {
	ID        uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	MemberID  uint64    `gorm:"not null;index" json:"member_id"`
	Platform  string    `gorm:"type:varchar(40);not null" json:"platform"`
	Label     string    `gorm:"type:varchar(80)" json:"label"`
	URL       string    `gorm:"type:varchar(500);not null" json:"url"`
	SortOrder int       `gorm:"not null;default:0" json:"sort_order"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	Member *TeamMember `gorm:"foreignKey:MemberID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (MemberLink) TableName() string { return "member_links" }
