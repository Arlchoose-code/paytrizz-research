package models

import "time"

const (
	MediaVisibilityPublic  = "public"
	MediaVisibilityPrivate = "private"
)

type Media struct {
	ID           uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	Module       string    `gorm:"type:varchar(40);not null;index" json:"module"`
	Visibility   string    `gorm:"type:varchar(20);not null;default:'public';index" json:"visibility"`
	Kind         string    `gorm:"type:varchar(20);not null;default:'image'" json:"kind"`
	PathOriginal string    `gorm:"type:varchar(500);not null" json:"path_original"`
	PathMedium   string    `gorm:"type:varchar(500)" json:"path_medium"`
	PathThumb    string    `gorm:"type:varchar(500)" json:"path_thumb"`
	Mime         string    `gorm:"type:varchar(100);not null" json:"mime"`
	SizeBytes    int64     `gorm:"not null" json:"size_bytes"`
	OriginalName string    `gorm:"type:varchar(255);not null" json:"original_name"`
	AltText      string    `gorm:"type:varchar(255)" json:"alt_text"`
	UploadedByID *uint64   `gorm:"index" json:"uploaded_by_id"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`

	UploadedBy *User `gorm:"foreignKey:UploadedByID;constraint:OnDelete:SET NULL;" json:"-"`
}

func (Media) TableName() string { return "media" }
