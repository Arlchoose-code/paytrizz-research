package structs

import "gorm.io/datatypes"

type CreateContentRevisionRequest struct {
	EntityType  string         `json:"entity_type" binding:"required,oneof=model work publication"`
	EntityID    uint64         `json:"entity_id" binding:"required,gt=0"`
	PayloadJSON datatypes.JSON `json:"payload_json" binding:"required"`
	SummaryNote string         `json:"summary_note" binding:"max=500"`
}

type ReviewContentRevisionRequest struct {
	Decision   string `json:"decision" binding:"required,oneof=approved rejected"`
	ReviewNote string `json:"review_note" binding:"max=500"`
}
