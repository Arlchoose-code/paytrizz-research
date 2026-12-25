package structs

import "time"

type SSOTicketResponse struct {
	Ticket    string    `json:"ticket"`
	Target    string    `json:"target"`
	ExpiresAt time.Time `json:"expires_at"`
}
