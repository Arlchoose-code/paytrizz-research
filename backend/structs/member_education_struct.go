package structs

type MemberEducationInput struct {
	Institution  string `json:"institution" binding:"required,max=160"`
	Degree       string `json:"degree" binding:"max=120"`
	FieldOfStudy string `json:"field_of_study" binding:"max=120"`
	StartYear    int    `json:"start_year"`
	EndYear      *int   `json:"end_year"`
	Description  string `json:"description" binding:"max=2000"`
	SortOrder    int    `json:"sort_order"`
}
