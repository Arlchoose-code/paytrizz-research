package structs

import "time"

type PasswordResetTokenMeta struct {
	ID        uint64    `json:"id"`
	UserID    uint64    `json:"user_id"`
	ExpiresAt time.Time `json:"expires_at"`
	CreatedAt time.Time `json:"created_at"`
}
