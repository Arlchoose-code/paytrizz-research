package structs

import "gorm.io/datatypes"

type UpdatePageSectionRequest struct {
	Title       *string         `json:"title" binding:"omitempty,max=160"`
	ContentJSON *datatypes.JSON `json:"content_json"`
	SortOrder   *int            `json:"sort_order"`
	IsActive    *bool           `json:"is_active"`
}
