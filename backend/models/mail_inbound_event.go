package models

import "time"

const (
	InboundStatusReceived    = "received"
	InboundStatusProcessed   = "processed"
	InboundStatusQuarantined = "quarantined"
	InboundStatusFailed      = "failed"
)

type MailInboundEvent struct {
	ID           uint64     `gorm:"primaryKey;autoIncrement" json:"id"`
	SESMessageID string     `gorm:"type:varchar(190);uniqueIndex;not null" json:"ses_message_id"`
	S3Bucket     string     `gorm:"type:varchar(190)" json:"s3_bucket"`
	S3Key        string     `gorm:"type:varchar(500)" json:"s3_key"`
	Recipients   StringList `gorm:"type:json" json:"recipients_json"`
	SpamVerdict  string     `gorm:"type:varchar(30)" json:"spam_verdict"`
	VirusVerdict string     `gorm:"type:varchar(30)" json:"virus_verdict"`
	Status       string     `gorm:"type:varchar(20);not null;default:'received';index" json:"status"`
	ErrorMessage string     `gorm:"type:text" json:"error_message"`
	ReceivedAt   time.Time  `gorm:"not null;index" json:"received_at"`
	CreatedAt    time.Time  `json:"created_at"`
}

func (MailInboundEvent) TableName() string { return "mail_inbound_events" }
