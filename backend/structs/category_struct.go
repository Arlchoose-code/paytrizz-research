package structs

type CreateCategoryRequest struct {
	Scope     string `json:"scope" binding:"required,oneof=model work research newsroom"`
	Name      string `json:"name" binding:"required,min=2,max=100"`
	SortOrder int    `json:"sort_order"`
}

type UpdateCategoryRequest struct {
	Name      *string `json:"name" binding:"omitempty,min=2,max=100"`
	SortOrder *int    `json:"sort_order"`
}
