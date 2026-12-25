package structs

type UpdateMediaRequest struct {
	AltText string `json:"alt_text" binding:"max=255"`
}
