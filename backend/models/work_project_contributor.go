package models

type WorkProjectContributor struct {
	ProjectID uint64 `gorm:"primaryKey" json:"project_id"`
	MemberID  uint64 `gorm:"primaryKey" json:"member_id"`
	RoleLabel string `gorm:"type:varchar(80)" json:"role_label"`
	SortOrder int    `gorm:"not null;default:0" json:"sort_order"`

	Project *WorkProject `gorm:"foreignKey:ProjectID;constraint:OnDelete:CASCADE;" json:"-"`
	Member  *TeamMember  `gorm:"foreignKey:MemberID;constraint:OnDelete:CASCADE;" json:"member,omitempty"`
}

func (WorkProjectContributor) TableName() string { return "work_project_contributors" }
