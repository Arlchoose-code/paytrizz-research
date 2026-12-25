package models

type WorkProjectTag struct {
	ProjectID uint64 `gorm:"primaryKey" json:"project_id"`
	TagID     uint64 `gorm:"primaryKey" json:"tag_id"`

	Project *WorkProject `gorm:"foreignKey:ProjectID;constraint:OnDelete:CASCADE;" json:"-"`
	Tag     *Tag         `gorm:"foreignKey:TagID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (WorkProjectTag) TableName() string { return "work_project_tags" }
