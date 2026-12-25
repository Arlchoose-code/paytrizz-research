package models

import "time"

type EmailOutbox struct {
	ID            uint64     `gorm:"primaryKey;autoIncrement" json:"id"`
	TemplateKey   *string    `gorm:"type:varchar(80);index" json:"template_key"`
	ToEmail       string     `gorm:"type:varchar(190);not null;index" json:"to_email"`
	ToName        *string    `gorm:"type:varchar(120)" json:"to_name"`
	ReplyTo       *string    `gorm:"type:varchar(190)" json:"reply_to"`
	Subject       string     `gorm:"type:varchar(255);not null" json:"subject"`
	BodyHTML      string     `gorm:"type:longtext" json:"body_html"`
	BodyText      string     `gorm:"type:longtext" json:"body_text"`
	RelatedType   *string    `gorm:"type:varchar(40)" json:"related_type"`
	RelatedID     *uint64    `gorm:"index" json:"related_id"`
	Status        string     `gorm:"type:varchar(20);not null;default:'pending';index" json:"status"`
	Attempts      int        `gorm:"not null;default:0" json:"attempts"`
	MaxAttempts   int        `gorm:"not null;default:5" json:"max_attempts"`
	NextAttemptAt time.Time  `gorm:"not null;index" json:"next_attempt_at"`
	LastError     *string    `gorm:"type:text" json:"last_error"`
	SESMessageID  *string    `gorm:"type:varchar(190)" json:"ses_message_id"`
	SentAt        *time.Time `json:"sent_at"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

func (EmailOutbox) TableName() string { return "email_outbox" }
