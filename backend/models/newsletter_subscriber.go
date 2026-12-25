package models

import "time"

type NewsletterSubscriber struct {
	ID                   uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	Email                string    `gorm:"type:varchar(190);uniqueIndex;not null" json:"email"`
	Status               string    `gorm:"type:varchar(20);not null;default:'active';index" json:"status"`
	Source               string    `gorm:"type:varchar(60);default:'footer'" json:"source"`
	UnsubscribeTokenHash string    `gorm:"type:varchar(128);index" json:"-"`
	CreatedAt            time.Time `json:"created_at"`
	UpdatedAt            time.Time `json:"updated_at"`
}

func (NewsletterSubscriber) TableName() string { return "newsletter_subscribers" }
