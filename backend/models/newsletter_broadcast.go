package models

import "time"

type NewsletterBroadcast struct {
	ID             uint64     `gorm:"primaryKey;autoIncrement" json:"id"`
	Subject        string     `gorm:"type:varchar(255);not null" json:"subject"`
	BodyHTML       string     `gorm:"type:longtext" json:"body_html"`
	BodyText       string     `gorm:"type:longtext" json:"body_text"`
	RecipientCount int        `gorm:"not null;default:0" json:"recipient_count"`
	Status         string     `gorm:"type:varchar(20);not null;default:'draft';index" json:"status"`
	SentByID       *uint64    `gorm:"index" json:"sent_by_id"`
	SentAt         *time.Time `json:"sent_at"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`

	SentBy *User `gorm:"foreignKey:SentByID;constraint:OnDelete:SET NULL;" json:"sent_by,omitempty"`
}

func (NewsletterBroadcast) TableName() string { return "newsletter_broadcasts" }
