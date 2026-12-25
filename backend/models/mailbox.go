package models

import (
	"time"

	"gorm.io/gorm"
)

const (
	MailboxOwnerCompany = "company"
	MailboxOwnerMember  = "member"

	MailboxStatusActive  = "active"
	MailboxStatusDeleted = "deleted"
)

type Mailbox struct {
	ID            uint64     `gorm:"primaryKey;autoIncrement" json:"id"`
	OwnerType     string     `gorm:"type:varchar(20);not null;index" json:"owner_type"`
	UserID        *uint64    `gorm:"index" json:"user_id"`
	LocalPart     string     `gorm:"type:varchar(64);not null;index" json:"local_part"`
	Address       string     `gorm:"type:varchar(190);uniqueIndex;not null" json:"address"`
	DisplayName   string     `gorm:"type:varchar(120);not null" json:"display_name"`
	SignatureHTML    string     `gorm:"type:text" json:"signature_html"`
	Color            string     `gorm:"type:varchar(7);not null;default:'#FCCF00'" json:"color"`
	IsDefault        bool       `gorm:"not null;default:false" json:"is_default"`
	AutoReplyEnabled bool       `gorm:"not null;default:false" json:"auto_reply_enabled"`
	AutoReplySubject string     `gorm:"type:varchar(255)" json:"auto_reply_subject"`
	AutoReplyBody    string     `gorm:"type:text" json:"auto_reply_body"`
	AutoReplyStartAt *time.Time `json:"auto_reply_start_at"`
	AutoReplyEndAt   *time.Time `json:"auto_reply_end_at"`
	Status           string     `gorm:"type:varchar(20);not null;default:'active';index" json:"status"`
	DeletedAt     *time.Time `gorm:"index" json:"deleted_at"`
	PurgeAfter    *time.Time `gorm:"index" json:"purge_after"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`

	User *User `gorm:"foreignKey:UserID;constraint:OnDelete:SET NULL;" json:"-"`
}

func (Mailbox) TableName() string { return "mailboxes" }

func (m *Mailbox) BeforeSave(_ *gorm.DB) error {
	m.LocalPart = normalizeEmail(m.LocalPart)
	m.Address = normalizeEmail(m.Address)
	m.DisplayName = stripHeaderCRLF(m.DisplayName)
	return nil
}
