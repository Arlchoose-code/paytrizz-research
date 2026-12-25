package models

import "time"

type MemberCertificate struct {
	ID            uint64     `gorm:"primaryKey;autoIncrement" json:"id"`
	MemberID      uint64     `gorm:"not null;index" json:"member_id"`
	Title         string     `gorm:"type:varchar(160);not null" json:"title"`
	Issuer        string     `gorm:"type:varchar(140);not null" json:"issuer"`
	IssuedAt      *time.Time `gorm:"type:date" json:"issued_at"`
	ExpiresAt     *time.Time `gorm:"type:date" json:"expires_at"`
	CredentialURL string     `gorm:"type:varchar(500)" json:"credential_url"`
	MediaID       *uint64    `gorm:"index" json:"media_id"`
	SortOrder     int        `gorm:"not null;default:0" json:"sort_order"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`

	Member *TeamMember `gorm:"foreignKey:MemberID;constraint:OnDelete:CASCADE;" json:"-"`
	Media  *Media      `gorm:"foreignKey:MediaID;constraint:OnDelete:SET NULL;" json:"media,omitempty"`
}

func (MemberCertificate) TableName() string { return "member_certificates" }
