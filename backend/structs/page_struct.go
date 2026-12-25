package structs

type UpdatePageRequest struct {
	Title    *string `json:"title" binding:"omitempty,min=2,max=120"`
	IsActive *bool   `json:"is_active"`
}

type ReorderPageSectionsRequest struct {
	SectionIDs []uint64 `json:"section_ids" binding:"required,min=1"`
}
