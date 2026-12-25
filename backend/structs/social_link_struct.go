package structs

type CreateSocialLinkRequest struct {
	Platform  string `json:"platform" binding:"required,min=1,max=40"`
	Label     string `json:"label" binding:"required,min=1,max=80"`
	IconName  string `json:"icon_name" binding:"max=40"`
	URL       string `json:"url" binding:"required,max=500"`
	SortOrder int    `json:"sort_order"`
	IsActive  *bool  `json:"is_active"`
}

type UpdateSocialLinkRequest struct {
	Platform  *string `json:"platform" binding:"omitempty,min=1,max=40"`
	Label     *string `json:"label" binding:"omitempty,min=1,max=80"`
	IconName  *string `json:"icon_name" binding:"omitempty,max=40"`
	URL       *string `json:"url" binding:"omitempty,max=500"`
	SortOrder *int    `json:"sort_order"`
	IsActive  *bool   `json:"is_active"`
}
