package models

type AIModelTag struct {
	ModelID uint64 `gorm:"primaryKey" json:"model_id"`
	TagID   uint64 `gorm:"primaryKey" json:"tag_id"`

	Model *AIModel `gorm:"foreignKey:ModelID;constraint:OnDelete:CASCADE;" json:"-"`
	Tag   *Tag     `gorm:"foreignKey:TagID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (AIModelTag) TableName() string { return "ai_model_tags" }
