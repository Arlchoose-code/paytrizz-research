package structs

type CreateInquiryRequest struct {
	Topic          string  `json:"topic" binding:"omitempty,oneof=research engineering model general member"`
	MemberID       *uint64 `json:"member_id"`
	Name           string  `json:"name" binding:"required,min=2,max=120"`
	Email          string  `json:"email" binding:"required,email,max=190"`
	Company        string  `json:"company" binding:"max=140"`
	Phone          string  `json:"phone" binding:"max=40"`
	Subject        string  `json:"subject" binding:"required,min=2,max=200"`
	Message        string  `json:"message" binding:"required,min=10,max=8000"`
	SourceURL      string  `json:"source_url" binding:"max=500"`
	Website        string  `json:"website"` // Honeypot field (must stay empty)
	TurnstileToken string  `json:"turnstile_token"`
}

type UpdateInquiryRequest struct {
	Status string `json:"status" binding:"required,oneof=new in_progress replied closed spam"`
}
