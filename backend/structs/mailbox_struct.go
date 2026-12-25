package structs

type CreateMailboxRequest struct {
	LocalPart   string `json:"local_part" binding:"required,min=3,max=32"`
	DisplayName string `json:"display_name" binding:"required,min=1,max=120"`
	Color       string `json:"color" binding:"omitempty,hexcolor"`
	IsDefault   bool   `json:"is_default"`
	OwnerType   string `json:"owner_type" binding:"omitempty,oneof=company member"`
}

type UpdateMailboxRequest struct {
	DisplayName      *string `json:"display_name" binding:"omitempty,min=1,max=120"`
	SignatureHTML    *string `json:"signature_html" binding:"omitempty,max=10000"`
	Color            *string `json:"color" binding:"omitempty,hexcolor"`
	IsDefault        *bool   `json:"is_default"`
	AutoReplyEnabled *bool   `json:"auto_reply_enabled"`
	AutoReplySubject *string `json:"auto_reply_subject" binding:"omitempty,max=255"`
	AutoReplyBody    *string `json:"auto_reply_body" binding:"omitempty,max=5000"`
	AutoReplyStartAt *string `json:"auto_reply_start_at"`
	AutoReplyEndAt   *string `json:"auto_reply_end_at"`
}
