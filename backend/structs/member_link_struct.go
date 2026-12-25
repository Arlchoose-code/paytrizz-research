package structs

type MemberLinkInput struct {
	Platform  string `json:"platform" binding:"required,oneof=github huggingface scholar orcid linkedin x threads facebook youtube instagram website"`
	Label     string `json:"label" binding:"max=80"`
	URL       string `json:"url" binding:"required,max=500"`
	SortOrder int    `json:"sort_order"`
}
