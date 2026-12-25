package structs

type MailInboundEventDTO struct {
	ID           uint64 `json:"id"`
	SESMessageID string `json:"ses_message_id"`
	Status       string `json:"status"`
}
