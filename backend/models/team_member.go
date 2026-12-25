package models

import (
	"time"

	"gorm.io/gorm"
)

type TeamMember struct {
	ID            uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID        uint64         `gorm:"uniqueIndex;not null" json:"user_id"`
	Slug          string         `gorm:"type:varchar(190);uniqueIndex;not null" json:"slug"`
	Name          string         `gorm:"type:varchar(120);not null;index" json:"name"`
	RoleTitle     string         `gorm:"type:varchar(120)" json:"role_title"`
	FocusArea     string         `gorm:"type:varchar(160)" json:"focus_area"`
	Bio           string         `gorm:"type:longtext" json:"bio"`
	Skills        StringList     `gorm:"column:skills_json;type:json" json:"skills"`
	Location      string         `gorm:"type:varchar(120)" json:"location"`
	AvatarMediaID *uint64        `gorm:"index" json:"avatar_media_id"`
	CVMediaID     *uint64        `gorm:"index" json:"cv_media_id"`
	IsCVPublic    bool           `gorm:"not null;default:false" json:"is_cv_public"`
	IsPublished   bool           `gorm:"not null;default:true;index" json:"is_published"`
	IsFeatured    bool           `gorm:"not null;default:false;index" json:"is_featured"`
	SortOrder     int            `gorm:"not null;default:0" json:"sort_order"`
	CreatedAt     time.Time      `json:"created_at"`
	UpdatedAt     time.Time      `json:"updated_at"`
	DeletedAt     gorm.DeletedAt `gorm:"index" json:"-"`

	User         *User               `gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE;" json:"user,omitempty"`
	AvatarMedia  *Media              `gorm:"foreignKey:AvatarMediaID;constraint:OnDelete:SET NULL;" json:"avatar_media,omitempty"`
	CVMedia      *Media              `gorm:"foreignKey:CVMediaID;constraint:OnDelete:SET NULL;" json:"cv_media,omitempty"`
	Experiences  []MemberExperience  `gorm:"foreignKey:MemberID" json:"experiences,omitempty"`
	Educations   []MemberEducation   `gorm:"foreignKey:MemberID" json:"educations,omitempty"`
	Certificates []MemberCertificate `gorm:"foreignKey:MemberID" json:"certificates,omitempty"`
	Links        []MemberLink        `gorm:"foreignKey:MemberID" json:"links,omitempty"`
}

func (TeamMember) TableName() string { return "team_members" }

func (m *TeamMember) BeforeSave(_ *gorm.DB) error {
	m.Name = stripHeaderCRLF(m.Name)
	m.RoleTitle = stripHeaderCRLF(m.RoleTitle)
	m.FocusArea = stripHeaderCRLF(m.FocusArea)
	return nil
}
