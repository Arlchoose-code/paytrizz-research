package models

type WorkProjectImage struct {
	ID        uint64 `gorm:"primaryKey;autoIncrement" json:"id"`
	ProjectID uint64 `gorm:"not null;index" json:"project_id"`
	MediaID   uint64 `gorm:"not null;index" json:"media_id"`
	Caption   string `gorm:"type:varchar(255)" json:"caption"`
	SortOrder int    `gorm:"not null;default:0" json:"sort_order"`

	Project *WorkProject `gorm:"foreignKey:ProjectID;constraint:OnDelete:CASCADE;" json:"-"`
	Media   *Media       `gorm:"foreignKey:MediaID;constraint:OnDelete:CASCADE;" json:"media,omitempty"`
}

func (WorkProjectImage) TableName() string { return "work_project_images" }
