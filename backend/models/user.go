package models

import (
	"time"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

type UserRole string

const (
	RoleAdmin  UserRole = "admin"
	RoleMember UserRole = "member"
)

type User struct {
	ID                   uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	Role                 UserRole       `gorm:"type:varchar(20);not null;default:'member';index" json:"role"`
	Name                 string         `gorm:"type:varchar(120);not null" json:"name"`
	Email                string         `gorm:"type:varchar(190);uniqueIndex;not null" json:"email"`
	PasswordHash         string         `gorm:"type:varchar(255);not null" json:"-"`
	IsActive             bool           `gorm:"not null;default:true;index" json:"is_active"`
	MustChangePassword   bool           `gorm:"not null;default:false" json:"must_change_password"`
	MailPolicyAcceptedAt *time.Time     `json:"mail_policy_accepted_at"`
	LastLoginAt          *time.Time     `json:"last_login_at"`
	LastLoginIP          *string        `gorm:"type:varchar(45)" json:"last_login_ip"`
	TwoFactorEnabled     bool           `gorm:"not null;default:false" json:"two_factor_enabled"`
	TwoFactorEmail       string         `gorm:"type:varchar(190)" json:"two_factor_email"`
	RecoveryCodesJSON    datatypes.JSON `gorm:"type:json" json:"-"`
	CreatedByID          *uint64        `gorm:"column:created_by_user_id;index" json:"created_by"`
	CreatedAt            time.Time      `json:"created_at"`
	UpdatedAt            time.Time      `json:"updated_at"`
	DeletedAt            gorm.DeletedAt `gorm:"index" json:"-"`

	TeamMember *TeamMember `gorm:"foreignKey:UserID" json:"team_member,omitempty"`
}

func (User) TableName() string { return "users" }

func (u *User) BeforeSave(_ *gorm.DB) error {
	u.Email = normalizeEmail(u.Email)
	u.Name = stripHeaderCRLF(u.Name)
	return nil
}
