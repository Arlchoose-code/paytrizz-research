package structs

type WorkProjectImageDTO struct {
	ID        uint64 `json:"id"`
	ProjectID uint64 `json:"project_id"`
	MediaID   uint64 `json:"media_id"`
	Caption   string `json:"caption"`
	SortOrder int    `json:"sort_order"`
}
