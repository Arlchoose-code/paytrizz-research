package models

type PublicationTag struct {
	PublicationID uint64 `gorm:"primaryKey" json:"publication_id"`
	TagID         uint64 `gorm:"primaryKey" json:"tag_id"`

	Publication *Publication `gorm:"foreignKey:PublicationID;constraint:OnDelete:CASCADE;" json:"-"`
	Tag         *Tag         `gorm:"foreignKey:TagID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (PublicationTag) TableName() string { return "publication_tags" }
