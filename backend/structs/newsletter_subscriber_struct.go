package structs

type SubscribeNewsletterRequest struct {
	Email          string `json:"email" binding:"required,email,max=190"`
	Source         string `json:"source" binding:"max=60"`
	Website        string `json:"website"` // Honeypot
	TurnstileToken string `json:"turnstile_token"`
}

type UnsubscribeNewsletterRequest struct {
	Token string `json:"token" binding:"required,min=16,max=255"`
}
