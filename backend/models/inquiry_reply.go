package models

import "time"

type InquiryReply struct {
	ID             uint64     `gorm:"primaryKey;autoIncrement" json:"id"`
	InquiryID      uint64     `gorm:"not null;index" json:"inquiry_id"`
	SenderUserID   *uint64    `gorm:"index" json:"sender_user_id"`
	FromAddress    string     `gorm:"type:varchar(190);not null" json:"from_address"`
	BodyHTML       string     `gorm:"type:longtext" json:"body_html"`
	BodyText       string     `gorm:"type:longtext" json:"body_text"`
	SESMessageID   *string    `gorm:"type:varchar(190)" json:"ses_message_id"`
	DeliveryStatus string     `gorm:"type:varchar(20);not null;default:'pending'" json:"delivery_status"`
	SentAt         *time.Time `json:"sent_at"`
	CreatedAt      time.Time  `json:"created_at"`

	Inquiry *Inquiry `gorm:"foreignKey:InquiryID;constraint:OnDelete:CASCADE;" json:"-"`
	Sender  *User    `gorm:"foreignKey:SenderUserID;constraint:OnDelete:SET NULL;" json:"sender,omitempty"`
}

func (InquiryReply) TableName() string { return "inquiry_replies" }
