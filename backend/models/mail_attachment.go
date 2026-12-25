package models

import "time"

type MailAttachment struct {
	ID             uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	MailboxID      *uint64   `gorm:"index" json:"mailbox_id"`
	UploaderUserID *uint64   `gorm:"index" json:"uploader_user_id"`
	MessageID      *uint64   `gorm:"index" json:"message_id"`
	OriginalName   string    `gorm:"type:varchar(255);not null" json:"original_name"`
	StoredName     string    `gorm:"type:varchar(255);not null;index" json:"-"`
	Mime           string    `gorm:"type:varchar(120);not null" json:"mime"`
	SizeBytes      int64     `gorm:"not null" json:"size_bytes"`
	SHA256         string    `gorm:"type:varchar(64);not null" json:"sha256"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`

	Mailbox *Mailbox     `gorm:"foreignKey:MailboxID;constraint:OnDelete:SET NULL;" json:"-"`
	Message *MailMessage `gorm:"foreignKey:MessageID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (MailAttachment) TableName() string { return "mail_attachments" }
