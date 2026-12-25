package structs

import "gorm.io/datatypes"

type CreateAIModelRequest struct {
	Name           string             `json:"name" binding:"required,min=2,max=160"`
	Version        string             `json:"version" binding:"max=40"`
	Summary        string             `json:"summary" binding:"required,min=5,max=320"`
	Content        string             `json:"content" binding:"required"`
	CoverMediaID   *uint64            `json:"cover_media_id"`
	CategoryID     *uint64            `json:"category_id"`
	ParamsLabel    string             `json:"params_label" binding:"max=60"`
	SizeLabel      string             `json:"size_label" binding:"max=60"`
	ContextLabel   string             `json:"context_label" binding:"max=60"`
	License        string             `json:"license" binding:"max=80"`
	ReleaseDate    *string            `json:"release_date"`
	SpecsJSON      datatypes.JSON     `json:"specs_json"`
	BenchmarksJSON datatypes.JSON     `json:"benchmarks_json"`
	InstallSnippet string             `json:"install_snippet" binding:"max=4000"`
	HFURL          string             `json:"hf_url" binding:"max=500"`
	GitHubURL      string             `json:"github_url" binding:"max=500"`
	DemoURL        string             `json:"demo_url" binding:"max=500"`
	PaperURL       string             `json:"paper_url" binding:"max=500"`
	BibTeX         string             `json:"bibtex" binding:"max=4000"`
	IsFeatured     bool               `json:"is_featured"`
	Status             string             `json:"status" binding:"omitempty,oneof=draft pending published rejected"`
	ReviewNote         string             `json:"review_note" binding:"max=500"`
	ScheduledPublishAt *string            `json:"scheduled_publish_at"`
	Contributors       []ContributorInput `json:"contributors"`
	TagIDs         []uint64           `json:"tag_ids"`
}

type UpdateAIModelRequest struct {
	Name           *string             `json:"name" binding:"omitempty,min=2,max=160"`
	Version        *string             `json:"version" binding:"omitempty,max=40"`
	Summary        *string             `json:"summary" binding:"omitempty,min=5,max=320"`
	Content        *string             `json:"content"`
	CoverMediaID   *uint64             `json:"cover_media_id"`
	ClearCover     bool                `json:"clear_cover"`
	CategoryID     *uint64             `json:"category_id"`
	ParamsLabel    *string             `json:"params_label" binding:"omitempty,max=60"`
	SizeLabel      *string             `json:"size_label" binding:"omitempty,max=60"`
	ContextLabel   *string             `json:"context_label" binding:"omitempty,max=60"`
	License        *string             `json:"license" binding:"omitempty,max=80"`
	ReleaseDate    *string             `json:"release_date"`
	SpecsJSON      *datatypes.JSON     `json:"specs_json"`
	BenchmarksJSON *datatypes.JSON     `json:"benchmarks_json"`
	InstallSnippet *string             `json:"install_snippet" binding:"omitempty,max=4000"`
	HFURL          *string             `json:"hf_url" binding:"omitempty,max=500"`
	GitHubURL      *string             `json:"github_url" binding:"omitempty,max=500"`
	DemoURL        *string             `json:"demo_url" binding:"omitempty,max=500"`
	PaperURL       *string             `json:"paper_url" binding:"omitempty,max=500"`
	BibTeX         *string             `json:"bibtex" binding:"omitempty,max=4000"`
	IsFeatured     *bool               `json:"is_featured"`
	Status             *string             `json:"status" binding:"omitempty,oneof=draft pending published rejected"`
	ReviewNote         *string             `json:"review_note" binding:"omitempty,max=500"`
	ScheduledPublishAt *string             `json:"scheduled_publish_at"`
	Contributors       *[]ContributorInput `json:"contributors"`
	TagIDs         *[]uint64           `json:"tag_ids"`
}
