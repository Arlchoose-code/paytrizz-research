package structs

type UpdateEmailTemplateRequest struct {
	Name     *string `json:"name" binding:"omitempty,min=2,max=140"`
	Subject  *string `json:"subject" binding:"omitempty,min=2,max=255"`
	BodyHTML *string `json:"body_html"`
	BodyText *string `json:"body_text"`
	IsActive *bool   `json:"is_active"`
}

type TestSendEmailTemplateRequest struct {
	ToEmail string `json:"to_email" binding:"required,email,max=190"`
}
