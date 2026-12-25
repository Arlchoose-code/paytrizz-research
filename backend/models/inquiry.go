package models

import "time"

type Inquiry struct {
	ID          uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	TicketCode  string    `gorm:"type:varchar(40);uniqueIndex;not null" json:"ticket_code"`
	Topic       string    `gorm:"type:varchar(30);not null;default:'general';index" json:"topic"`
	MemberID    *uint64   `gorm:"index" json:"member_id"`
	Name        string    `gorm:"type:varchar(120);not null" json:"name"`
	Email       string    `gorm:"type:varchar(190);not null;index" json:"email"`
	Company     string    `gorm:"type:varchar(140)" json:"company"`
	Phone       string    `gorm:"type:varchar(40)" json:"phone"`
	Subject     string    `gorm:"type:varchar(200);not null" json:"subject"`
	Message     string    `gorm:"type:text;not null" json:"message"`
	Status      string    `gorm:"type:varchar(20);not null;default:'new';index" json:"status"`
	HandledByID *uint64   `gorm:"index" json:"handled_by_id"`
	IP          string    `gorm:"type:varchar(45)" json:"ip"`
	UserAgent   string    `gorm:"type:varchar(500)" json:"user_agent"`
	SourceURL   string    `gorm:"type:varchar(500)" json:"source_url"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`

	Member  *TeamMember    `gorm:"foreignKey:MemberID;constraint:OnDelete:SET NULL;" json:"member,omitempty"`
	Handler *User          `gorm:"foreignKey:HandledByID;constraint:OnDelete:SET NULL;" json:"handler,omitempty"`
	Replies []InquiryReply `gorm:"foreignKey:InquiryID" json:"replies,omitempty"`
}

func (Inquiry) TableName() string { return "inquiries" }
