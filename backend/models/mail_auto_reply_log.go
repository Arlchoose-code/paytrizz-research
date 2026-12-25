package models

import "time"

type MailAutoReplyLog struct {
	ID            uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	MailboxID     uint64    `gorm:"not null;index" json:"mailbox_id"`
	SenderAddress string    `gorm:"type:varchar(190);not null;index" json:"sender_address"`
	RepliedAt     time.Time `gorm:"not null;index" json:"replied_at"`

	Mailbox *Mailbox `gorm:"foreignKey:MailboxID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (MailAutoReplyLog) TableName() string { return "mail_auto_reply_logs" }
