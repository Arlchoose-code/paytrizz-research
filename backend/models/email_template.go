package models

import (
	"time"

	"gorm.io/datatypes"
)

type EmailTemplate struct {
	ID            uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	Key           string         `gorm:"type:varchar(80);uniqueIndex;not null" json:"key"`
	Name          string         `gorm:"type:varchar(140);not null" json:"name"`
	Subject       string         `gorm:"type:varchar(255);not null" json:"subject"`
	BodyHTML      string         `gorm:"type:longtext;not null" json:"body_html"`
	BodyText      string         `gorm:"type:longtext;not null" json:"body_text"`
	VariablesJSON datatypes.JSON `gorm:"type:json" json:"variables_json"`
	IsActive      bool           `gorm:"not null;default:true" json:"is_active"`
	CreatedAt     time.Time      `json:"created_at"`
	UpdatedAt     time.Time      `json:"updated_at"`
}

func (EmailTemplate) TableName() string { return "email_templates" }
