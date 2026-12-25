package models

type AIModelContributor struct {
	ModelID   uint64 `gorm:"primaryKey" json:"model_id"`
	MemberID  uint64 `gorm:"primaryKey" json:"member_id"`
	RoleLabel string `gorm:"type:varchar(80)" json:"role_label"`
	SortOrder int    `gorm:"not null;default:0" json:"sort_order"`

	Model  *AIModel    `gorm:"foreignKey:ModelID;constraint:OnDelete:CASCADE;" json:"-"`
	Member *TeamMember `gorm:"foreignKey:MemberID;constraint:OnDelete:CASCADE;" json:"member,omitempty"`
}

func (AIModelContributor) TableName() string { return "ai_model_contributors" }
