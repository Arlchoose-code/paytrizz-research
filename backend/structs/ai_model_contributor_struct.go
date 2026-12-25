package structs

type AIModelContributorDTO struct {
	ModelID   uint64 `json:"model_id"`
	MemberID  uint64 `json:"member_id"`
	RoleLabel string `json:"role_label"`
	SortOrder int    `json:"sort_order"`
}
