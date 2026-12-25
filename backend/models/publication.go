package models

import (
	"time"

	"gorm.io/gorm"
)

const (
	PublicationTypeResearch = "research"
	PublicationTypeNewsroom = "newsroom"
)

type Publication struct {
	ID             uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	Type           string         `gorm:"type:varchar(20);not null;default:'research';index" json:"type"`
	Slug           string         `gorm:"type:varchar(190);uniqueIndex;not null" json:"slug"`
	Title          string         `gorm:"type:varchar(200);not null;index" json:"title"`
	Excerpt        string         `gorm:"type:varchar(360)" json:"excerpt"`
	Content        string         `gorm:"type:longtext" json:"content"`
	CoverMediaID   *uint64        `gorm:"index" json:"cover_media_id"`
	CategoryID     *uint64        `gorm:"index" json:"category_id"`
	ReadingMinutes int            `gorm:"not null;default:1" json:"reading_minutes"`
	PaperURL       string         `gorm:"type:varchar(500)" json:"paper_url"`
	CodeURL        string         `gorm:"type:varchar(500)" json:"code_url"`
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

	CoverMedia   *Media                   `gorm:"foreignKey:CoverMediaID;constraint:OnDelete:SET NULL;" json:"cover_media,omitempty"`
	Category     *Category                `gorm:"foreignKey:CategoryID;constraint:OnDelete:SET NULL;" json:"category,omitempty"`
	Author       *User                    `gorm:"foreignKey:CreatedBy" json:"author,omitempty"`
	Reviewer     *User                    `gorm:"foreignKey:ReviewedBy" json:"reviewer,omitempty"`
	Contributors []PublicationContributor `gorm:"foreignKey:PublicationID" json:"contributors,omitempty"`
	Tags         []Tag                    `gorm:"many2many:publication_tags;joinForeignKey:PublicationID;joinReferences:TagID" json:"tags,omitempty"`
}

func (Publication) TableName() string { return "publications" }

func (p *Publication) BeforeSave(_ *gorm.DB) error {
	p.Title = stripHeaderCRLF(p.Title)
	return nil
}
