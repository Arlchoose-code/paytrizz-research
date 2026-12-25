package structs

import "time"

type UserResponse struct {
	ID                   uint64     `json:"id"`
	Role                 string     `json:"role"`
	Name                 string     `json:"name"`
	Email                string     `json:"email"`
	IsActive             bool       `json:"is_active"`
	MustChangePassword   bool       `json:"must_change_password"`
	MailPolicyAcceptedAt *time.Time `json:"mail_policy_accepted_at"`
	LastLoginAt          *time.Time `json:"last_login_at"`
	CreatedAt            time.Time  `json:"created_at"`
}

type PublicAuthorSummary struct {
	ID   uint64 `json:"id"`
	Name string `json:"name"`
}
