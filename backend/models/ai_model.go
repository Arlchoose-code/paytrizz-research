package models

import (
	"time"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

type AIModel struct {
	ID             uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	Slug           string         `gorm:"type:varchar(190);uniqueIndex;not null" json:"slug"`
	Name           string         `gorm:"type:varchar(160);not null;index" json:"name"`
	Version        string         `gorm:"type:varchar(40)" json:"version"`
	Summary        string         `gorm:"type:varchar(320)" json:"summary"`
	Content        string         `gorm:"type:longtext" json:"content"`
	CoverMediaID   *uint64        `gorm:"index" json:"cover_media_id"`
	CategoryID     *uint64        `gorm:"index" json:"category_id"`
	ParamsLabel    string         `gorm:"type:varchar(60)" json:"params_label"`
	SizeLabel      string         `gorm:"type:varchar(60)" json:"size_label"`
	ContextLabel   string         `gorm:"type:varchar(60)" json:"context_label"`
	License        string         `gorm:"type:varchar(80)" json:"license"`
	ReleaseDate    *time.Time     `gorm:"type:date" json:"release_date"`
	SpecsJSON      datatypes.JSON `gorm:"type:json" json:"specs_json"`
	BenchmarksJSON datatypes.JSON `gorm:"type:json" json:"benchmarks_json"`
	InstallSnippet string         `gorm:"type:text" json:"install_snippet"`
	HFURL          string         `gorm:"type:varchar(500)" json:"hf_url"`
	GitHubURL      string         `gorm:"type:varchar(500)" json:"github_url"`
	DemoURL        string         `gorm:"type:varchar(500)" json:"demo_url"`
	PaperURL       string         `gorm:"type:varchar(500)" json:"paper_url"`
	BibTeX         string         `gorm:"type:text" json:"bibtex"`
	IsFeatured     bool           `gorm:"not null;default:false;index" json:"is_featured"`
	Status         string         `gorm:"type:varchar(30);not null;default:'draft';index" json:"status"`
	CreatedBy      uint64         `gorm:"not null;index" json:"created_by"`
	ReviewedBy     *uint64        `gorm:"index" json:"reviewed_by"`
	ReviewedAt     *time.Time     `json:"reviewed_at"`
	ReviewNote         string         `gorm:"type:varchar(500)" json:"review_note"`
	ScheduledPublishAt *time.Time     `gorm:"index" json:"scheduled_publish_at"`
	PublishedAt        *time.Time     `gorm:"index" json:"published_at"`
	CreatedAt      time.Time      `json:"created_at"`
	UpdatedAt      time.Time      `json:"updated_at"`
	DeletedAt      gorm.DeletedAt `gorm:"index" json:"-"`

	CoverMedia   *Media               `gorm:"foreignKey:CoverMediaID;constraint:OnDelete:SET NULL;" json:"cover_media,omitempty"`
	Category     *Category            `gorm:"foreignKey:CategoryID;constraint:OnDelete:SET NULL;" json:"category,omitempty"`
	Author       *User                `gorm:"foreignKey:CreatedBy" json:"author,omitempty"`
	Reviewer     *User                `gorm:"foreignKey:ReviewedBy" json:"reviewer,omitempty"`
	Contributors []AIModelContributor `gorm:"foreignKey:ModelID" json:"contributors,omitempty"`
	Tags         []Tag                `gorm:"many2many:ai_model_tags;joinForeignKey:ModelID;joinReferences:TagID" json:"tags,omitempty"`
}

func (AIModel) TableName() string { return "ai_models" }

func (m *AIModel) BeforeSave(_ *gorm.DB) error {
	m.Name = stripHeaderCRLF(m.Name)
	return nil
}
