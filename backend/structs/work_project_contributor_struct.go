package structs

type WorkProjectContributorDTO struct {
	ProjectID uint64 `json:"project_id"`
	MemberID  uint64 `json:"member_id"`
	RoleLabel string `json:"role_label"`
	SortOrder int    `json:"sort_order"`
}
