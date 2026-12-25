package structs

type UpdateSEOSettingRequest struct {
	Title       *string `json:"title" binding:"omitempty,min=2,max=120"`
	Description *string `json:"description" binding:"omitempty,max=320"`
	OGMediaID   *uint64 `json:"og_media_id"`
	ClearOG     bool    `json:"clear_og"`
	RobotsIndex *bool   `json:"robots_index"`
}
