package models

import (
	"time"

	"gorm.io/datatypes"
)

type AuditLog struct {
	ID          uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	ActorUserID *uint64        `gorm:"index" json:"actor_user_id"`
	Module      string         `gorm:"type:varchar(50);not null;index" json:"module"`
	Action      string         `gorm:"type:varchar(50);not null;index" json:"action"`
	EntityType  string         `gorm:"type:varchar(50)" json:"entity_type"`
	EntityID    *uint64        `json:"entity_id"`
	Description string         `gorm:"type:varchar(500)" json:"description"`
	MetaJSON    datatypes.JSON `gorm:"type:json" json:"meta_json"`
	IP          string         `gorm:"type:varchar(45)" json:"ip"`
	UserAgent   string         `gorm:"type:varchar(500)" json:"user_agent"`
	CreatedAt   time.Time      `gorm:"index" json:"created_at"`

	Actor *User `gorm:"foreignKey:ActorUserID;constraint:OnDelete:SET NULL;" json:"actor,omitempty"`
}

func (AuditLog) TableName() string { return "audit_logs" }
