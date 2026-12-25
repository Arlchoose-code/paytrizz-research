package models

import (
	"time"

	"gorm.io/datatypes"
)

type ContentRevision struct {
	ID          uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	EntityType  string         `gorm:"type:varchar(30);not null;index:idx_rev_entity,priority:1" json:"entity_type"`
	EntityID    uint64         `gorm:"not null;index:idx_rev_entity,priority:2" json:"entity_id"`
	SubmittedBy uint64         `gorm:"not null;index" json:"submitted_by"`
	PayloadJSON datatypes.JSON `gorm:"type:json;not null" json:"payload_json"`
	SummaryNote string         `gorm:"type:varchar(500)" json:"summary_note"`
	Status      string         `gorm:"type:varchar(20);not null;default:'pending';index" json:"status"`
	ReviewedBy  *uint64        `gorm:"index" json:"reviewed_by"`
	ReviewedAt  *time.Time     `json:"reviewed_at"`
	ReviewNote  string         `gorm:"type:varchar(500)" json:"review_note"`
	CreatedAt   time.Time      `json:"created_at"`
	UpdatedAt   time.Time      `json:"updated_at"`

	Submitter *User `gorm:"foreignKey:SubmittedBy" json:"submitter,omitempty"`
	Reviewer  *User `gorm:"foreignKey:ReviewedBy" json:"reviewer,omitempty"`
}

func (ContentRevision) TableName() string { return "content_revisions" }
