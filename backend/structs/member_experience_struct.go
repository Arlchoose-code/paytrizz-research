package structs

type MemberExperienceInput struct {
	Company     string  `json:"company" binding:"required,max=140"`
	Position    string  `json:"position" binding:"required,max=140"`
	Location    string  `json:"location" binding:"max=120"`
	StartDate   *string `json:"start_date"`
	EndDate     *string `json:"end_date"`
	IsCurrent   bool    `json:"is_current"`
	Description string  `json:"description" binding:"max=2000"`
	SortOrder   int     `json:"sort_order"`
}
