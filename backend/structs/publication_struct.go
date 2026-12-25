package structs

type CreatePublicationRequest struct {
	Type         string             `json:"type" binding:"required,oneof=research newsroom"`
	Title        string             `json:"title" binding:"required,min=2,max=200"`
	Excerpt      string             `json:"excerpt" binding:"required,min=5,max=360"`
	Content      string             `json:"content" binding:"required"`
	CoverMediaID *uint64            `json:"cover_media_id"`
	CategoryID   *uint64            `json:"category_id"`
	PaperURL     string             `json:"paper_url" binding:"max=500"`
	CodeURL      string             `json:"code_url" binding:"max=500"`
	BibTeX       string             `json:"bibtex" binding:"max=4000"`
	IsFeatured   bool               `json:"is_featured"`
	Status             string             `json:"status" binding:"omitempty,oneof=draft pending published rejected"`
	ReviewNote         string             `json:"review_note" binding:"max=500"`
	ScheduledPublishAt *string            `json:"scheduled_publish_at"`
	Contributors       []ContributorInput `json:"contributors"`
	TagIDs       []uint64           `json:"tag_ids"`
}

type UpdatePublicationRequest struct {
	Title        *string             `json:"title" binding:"omitempty,min=2,max=200"`
	Excerpt      *string             `json:"excerpt" binding:"omitempty,min=5,max=360"`
	Content      *string             `json:"content"`
	CoverMediaID *uint64             `json:"cover_media_id"`
	ClearCover   bool                `json:"clear_cover"`
	CategoryID   *uint64             `json:"category_id"`
	PaperURL     *string             `json:"paper_url" binding:"omitempty,max=500"`
	CodeURL      *string             `json:"code_url" binding:"omitempty,max=500"`
	BibTeX       *string             `json:"bibtex" binding:"omitempty,max=4000"`
	IsFeatured   *bool               `json:"is_featured"`
	Status             *string             `json:"status" binding:"omitempty,oneof=draft pending published rejected"`
	ReviewNote         *string             `json:"review_note" binding:"omitempty,max=500"`
	ScheduledPublishAt *string             `json:"scheduled_publish_at"`
	Contributors       *[]ContributorInput `json:"contributors"`
	TagIDs       *[]uint64           `json:"tag_ids"`
}
