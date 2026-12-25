package structs

type CreateMenuItemRequest struct {
	Location   string  `json:"location" binding:"required,oneof=header footer"`
	ParentID   *uint64 `json:"parent_id"`
	Label      string  `json:"label" binding:"required,min=1,max=80"`
	URL        string  `json:"url" binding:"required,max=500"`
	IsExternal bool    `json:"is_external"`
	SortOrder  int     `json:"sort_order"`
	IsActive   *bool   `json:"is_active"`
}

type UpdateMenuItemRequest struct {
	Location   *string `json:"location" binding:"omitempty,oneof=header footer"`
	ParentID   *uint64 `json:"parent_id"`
	Label      *string `json:"label" binding:"omitempty,min=1,max=80"`
	URL        *string `json:"url" binding:"omitempty,max=500"`
	IsExternal *bool   `json:"is_external"`
	SortOrder  *int    `json:"sort_order"`
	IsActive   *bool   `json:"is_active"`
}
