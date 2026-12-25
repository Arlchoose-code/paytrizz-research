package models

import "time"

type MailSubscription struct {
	ID                uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	MailboxID         uint64    `gorm:"not null;uniqueIndex:idx_sub_box_sender,priority:1" json:"mailbox_id"`
	SenderAddress     string    `gorm:"type:varchar(190);not null;uniqueIndex:idx_sub_box_sender,priority:2" json:"sender_address"`
	SenderName        string    `gorm:"type:varchar(160)" json:"sender_name"`
	UnsubscribeHTTP   string    `gorm:"type:varchar(500)" json:"unsubscribe_http"`
	UnsubscribeMailto string    `gorm:"type:varchar(255)" json:"unsubscribe_mailto"`
	Status            string    `gorm:"type:varchar(20);not null;default:'active';index" json:"status"`
	LastSeenAt        time.Time `json:"last_seen_at"`
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`

	Mailbox *Mailbox `gorm:"foreignKey:MailboxID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (MailSubscription) TableName() string { return "mail_subscriptions" }
