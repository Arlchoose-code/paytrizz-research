package structs

type PublicationContributorDTO struct {
	PublicationID uint64 `json:"publication_id"`
	MemberID      uint64 `json:"member_id"`
	RoleLabel     string `json:"role_label"`
	SortOrder     int    `json:"sort_order"`
}
