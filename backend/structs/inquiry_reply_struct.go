package structs

type CreateInquiryReplyRequest struct {
	FromAddress string `json:"from_address" binding:"omitempty,email,max=190"`
	Subject     string `json:"subject" binding:"omitempty,max=250"`
	BodyText    string `json:"body_text" binding:"required,min=2,max=20000"`
	BodyHTML    string `json:"body_html" binding:"max=50000"`
}
