package structs

// APIResponse defines the unified JSON response envelope
type APIResponse struct {
	Success bool        `json:"success"`
	Message string      `json:"message"`
	Data    interface{} `json:"data,omitempty"`
	Errors  interface{} `json:"errors,omitempty"`
}

// ContributorInput is used when assigning team members to models, work projects, or publications
type ContributorInput struct {
	MemberID  uint64 `json:"member_id" binding:"required,gt=0"`
	RoleLabel string `json:"role_label" binding:"max=80"`
	SortOrder int    `json:"sort_order"`
}

// ProjectImageInput is used when attaching gallery images to work projects
type ProjectImageInput struct {
	MediaID   uint64 `json:"media_id" binding:"required,gt=0"`
	Caption   string `json:"caption" binding:"max=255"`
	SortOrder int    `json:"sort_order"`
}

// NextRevalidatePayload is sent by RevalidationWorker to Next.js /api/revalidate
type NextRevalidatePayload struct {
	Secret string  `json:"secret"`
	Tag    string  `json:"tag"`
	Path   *string `json:"path,omitempty"`
}
