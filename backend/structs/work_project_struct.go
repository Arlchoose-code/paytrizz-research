package structs

type CreateWorkProjectRequest struct {
	Title        string              `json:"title" binding:"required,min=2,max=190"`
	Excerpt      string              `json:"excerpt" binding:"required,min=5,max=320"`
	Content      string              `json:"content" binding:"required"`
	CoverMediaID *uint64             `json:"cover_media_id"`
	CategoryID   *uint64             `json:"category_id"`
	ClientName   string              `json:"client_name" binding:"max=120"`
	ProjectURL   string              `json:"project_url" binding:"max=500"`
	RepoURL      string              `json:"repo_url" binding:"max=500"`
	StartedAt    *string             `json:"started_at"`
	CompletedAt  *string             `json:"completed_at"`
	IsCaseStudy  bool                `json:"is_case_study"`
	Challenge    string              `json:"challenge" binding:"max=4000"`
	Solution     string              `json:"solution" binding:"max=4000"`
	Result       string              `json:"result" binding:"max=4000"`
	IsFeatured   bool                `json:"is_featured"`
	Status             string              `json:"status" binding:"omitempty,oneof=draft pending published rejected"`
	ReviewNote         string              `json:"review_note" binding:"max=500"`
	ScheduledPublishAt *string             `json:"scheduled_publish_at"`
	Contributors       []ContributorInput  `json:"contributors"`
	Images       []ProjectImageInput `json:"images"`
	TagIDs       []uint64            `json:"tag_ids"`
}

type UpdateWorkProjectRequest struct {
	Title        *string              `json:"title" binding:"omitempty,min=2,max=190"`
	Excerpt      *string              `json:"excerpt" binding:"omitempty,min=5,max=320"`
	Content      *string              `json:"content"`
	CoverMediaID *uint64              `json:"cover_media_id"`
	ClearCover   bool                 `json:"clear_cover"`
	CategoryID   *uint64              `json:"category_id"`
	ClientName   *string              `json:"client_name" binding:"omitempty,max=120"`
	ProjectURL   *string              `json:"project_url" binding:"omitempty,max=500"`
	RepoURL      *string              `json:"repo_url" binding:"omitempty,max=500"`
	StartedAt    *string              `json:"started_at"`
	CompletedAt  *string              `json:"completed_at"`
	IsCaseStudy  *bool                `json:"is_case_study"`
	Challenge    *string              `json:"challenge" binding:"omitempty,max=4000"`
	Solution     *string              `json:"solution" binding:"omitempty,max=4000"`
	Result       *string              `json:"result" binding:"omitempty,max=4000"`
	IsFeatured   *bool                `json:"is_featured"`
	Status             *string              `json:"status" binding:"omitempty,oneof=draft pending published rejected"`
	ReviewNote         *string              `json:"review_note" binding:"omitempty,max=500"`
	ScheduledPublishAt *string              `json:"scheduled_publish_at"`
	Contributors       *[]ContributorInput  `json:"contributors"`
	Images       *[]ProjectImageInput `json:"images"`
	TagIDs       *[]uint64            `json:"tag_ids"`
}
