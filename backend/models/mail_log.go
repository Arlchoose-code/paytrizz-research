package models

import (
	"time"

	"gorm.io/datatypes"
)

type MailLog struct {
	ID             uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	ActorUserID    *uint64        `gorm:"index" json:"actor_user_id"`
	MailboxID      *uint64        `gorm:"index" json:"mailbox_id"`
	MailboxAddress string         `gorm:"type:varchar(190);index" json:"mailbox_address"`
	Event          string         `gorm:"type:varchar(40);not null;index" json:"event"`
	MetaJSON       datatypes.JSON `gorm:"type:json" json:"meta_json"`
	IP             string         `gorm:"type:varchar(45)" json:"ip"`
	UserAgent      string         `gorm:"type:varchar(500)" json:"user_agent"`
	CreatedAt      time.Time      `gorm:"index" json:"created_at"`

	Actor   *User    `gorm:"foreignKey:ActorUserID;constraint:OnDelete:SET NULL;" json:"actor,omitempty"`
	Mailbox *Mailbox `gorm:"foreignKey:MailboxID;constraint:OnDelete:SET NULL;" json:"-"`
}

func (MailLog) TableName() string { return "mail_logs" }
