package models

type PublicationContributor struct {
	PublicationID uint64 `gorm:"primaryKey" json:"publication_id"`
	MemberID      uint64 `gorm:"primaryKey" json:"member_id"`
	RoleLabel     string `gorm:"type:varchar(80)" json:"role_label"`
	SortOrder     int    `gorm:"not null;default:0" json:"sort_order"`

	Publication *Publication `gorm:"foreignKey:PublicationID;constraint:OnDelete:CASCADE;" json:"-"`
	Member      *TeamMember  `gorm:"foreignKey:MemberID;constraint:OnDelete:CASCADE;" json:"member,omitempty"`
}

func (PublicationContributor) TableName() string { return "publication_contributors" }
