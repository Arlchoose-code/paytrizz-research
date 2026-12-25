package models

import "time"

const (
	OTPPurposeLogin2FA  = "login_2fa"
	OTPPurposeEnable2FA = "enable_2fa"
)

type LoginOTP struct {
	ID          uint64     `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID      uint64     `gorm:"not null;index" json:"user_id"`
	Purpose     string     `gorm:"type:varchar(24);not null;index" json:"purpose"`
	TargetEmail string     `gorm:"type:varchar(190);not null" json:"target_email"`
	CodeHash    string     `gorm:"type:varchar(64);not null" json:"-"`
	Attempts    int        `gorm:"not null;default:0" json:"attempts"`
	ExpiresAt   time.Time  `gorm:"not null;index" json:"expires_at"`
	UsedAt      *time.Time `json:"used_at"`
	CreatedAt   time.Time  `gorm:"index" json:"created_at"`

	User *User `gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (LoginOTP) TableName() string { return "login_otps" }
