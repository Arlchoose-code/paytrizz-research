package models

import (
	"time"

	"gorm.io/gorm"
)

type WorkProject struct {
	ID           uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	Slug         string         `gorm:"type:varchar(190);uniqueIndex;not null" json:"slug"`
	Title        string         `gorm:"type:varchar(190);not null;index" json:"title"`
	Excerpt      string         `gorm:"type:varchar(320)" json:"excerpt"`
	Content      string         `gorm:"type:longtext" json:"content"`
	CoverMediaID *uint64        `gorm:"index" json:"cover_media_id"`
	CategoryID   *uint64        `gorm:"index" json:"category_id"`
	ClientName   string         `gorm:"type:varchar(120)" json:"client_name"`
	ProjectURL   string         `gorm:"type:varchar(500)" json:"project_url"`
	RepoURL      string         `gorm:"type:varchar(500)" json:"repo_url"`
	StartedAt    *time.Time     `gorm:"type:date" json:"started_at"`
	CompletedAt  *time.Time     `gorm:"type:date" json:"completed_at"`
	IsCaseStudy  bool           `gorm:"not null;default:false" json:"is_case_study"`
	Challenge    string         `gorm:"type:text" json:"challenge"`
	Solution     string         `gorm:"type:text" json:"solution"`
	Result       string         `gorm:"type:text" json:"result"`
	IsFeatured   bool           `gorm:"not null;default:false;index" json:"is_featured"`
	Status       string         `gorm:"type:varchar(30);not null;default:'draft';index" json:"status"`
	CreatedBy    uint64         `gorm:"not null;index" json:"created_by"`
	ReviewedBy   *uint64        `gorm:"index" json:"reviewed_by"`
	ReviewedAt   *time.Time     `json:"reviewed_at"`
	ReviewNote         string         `gorm:"type:varchar(500)" json:"review_note"`
	ScheduledPublishAt *time.Time     `gorm:"index" json:"scheduled_publish_at"`
	PublishedAt        *time.Time     `gorm:"index" json:"published_at"`
	CreatedAt    time.Time      `json:"created_at"`
	UpdatedAt    time.Time      `json:"updated_at"`
	DeletedAt    gorm.DeletedAt `gorm:"index" json:"-"`

	CoverMedia   *Media                   `gorm:"foreignKey:CoverMediaID;constraint:OnDelete:SET NULL;" json:"cover_media,omitempty"`
	Category     *Category                `gorm:"foreignKey:CategoryID;constraint:OnDelete:SET NULL;" json:"category,omitempty"`
	Author       *User                    `gorm:"foreignKey:CreatedBy" json:"author,omitempty"`
	Reviewer     *User                    `gorm:"foreignKey:ReviewedBy" json:"reviewer,omitempty"`
	Contributors []WorkProjectContributor `gorm:"foreignKey:ProjectID" json:"contributors,omitempty"`
	Images       []WorkProjectImage       `gorm:"foreignKey:ProjectID" json:"images,omitempty"`
	Tags         []Tag                    `gorm:"many2many:work_project_tags;joinForeignKey:ProjectID;joinReferences:TagID" json:"tags,omitempty"`
}

func (WorkProject) TableName() string { return "work_projects" }

func (w *WorkProject) BeforeSave(_ *gorm.DB) error {
	w.Title = stripHeaderCRLF(w.Title)
	return nil
}
