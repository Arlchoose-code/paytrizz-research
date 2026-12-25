package models

import "time"

const (
	CannedScopeShared   = "shared"
	CannedScopePersonal = "personal"
)

type CannedReply struct {
	ID        uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID    *uint64   `gorm:"index" json:"user_id"`
	Scope     string    `gorm:"type:varchar(20);not null;default:'personal';index" json:"scope"`
	Title     string    `gorm:"type:varchar(120);not null" json:"title"`
	Category  string    `gorm:"type:varchar(60)" json:"category"`
	Subject   string    `gorm:"type:varchar(255)" json:"subject"`
	BodyHTML  string    `gorm:"type:text" json:"body_html"`
	BodyText  string    `gorm:"type:text" json:"body_text"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	User *User `gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (CannedReply) TableName() string { return "canned_replies" }
