package models

import "time"

type MemberExperience struct {
	ID          uint64     `gorm:"primaryKey;autoIncrement" json:"id"`
	MemberID    uint64     `gorm:"not null;index" json:"member_id"`
	Company     string     `gorm:"type:varchar(140);not null" json:"company"`
	Position    string     `gorm:"type:varchar(140);not null" json:"position"`
	Location    string     `gorm:"type:varchar(120)" json:"location"`
	StartDate   *time.Time `gorm:"type:date" json:"start_date"`
	EndDate     *time.Time `gorm:"type:date" json:"end_date"`
	IsCurrent   bool       `gorm:"not null;default:false" json:"is_current"`
	Description string     `gorm:"type:text" json:"description"`
	SortOrder   int        `gorm:"not null;default:0" json:"sort_order"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`

	Member *TeamMember `gorm:"foreignKey:MemberID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (MemberExperience) TableName() string { return "member_experiences" }
