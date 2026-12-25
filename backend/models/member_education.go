package models

import "time"

type MemberEducation struct {
	ID           uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	MemberID     uint64    `gorm:"not null;index" json:"member_id"`
	Institution  string    `gorm:"type:varchar(160);not null" json:"institution"`
	Degree       string    `gorm:"type:varchar(120)" json:"degree"`
	FieldOfStudy string    `gorm:"type:varchar(120)" json:"field_of_study"`
	StartYear    int       `json:"start_year"`
	EndYear      *int      `json:"end_year"`
	Description  string    `gorm:"type:text" json:"description"`
	SortOrder    int       `gorm:"not null;default:0" json:"sort_order"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`

	Member *TeamMember `gorm:"foreignKey:MemberID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (MemberEducation) TableName() string { return "member_educations" }
