package structs

type CreateMailLabelRequest struct {
	Name  string `json:"name" binding:"required,min=1,max=60"`
	Color string `json:"color" binding:"omitempty,hexcolor"`
}

type UpdateMailLabelRequest struct {
	Name  *string `json:"name" binding:"omitempty,min=1,max=60"`
	Color *string `json:"color" binding:"omitempty,hexcolor"`
}

type AssignMailLabelsRequest struct {
	LabelIDs []uint64 `json:"label_ids" binding:"max=20"`
}
