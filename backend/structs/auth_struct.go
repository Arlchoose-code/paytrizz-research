package structs

type LoginRequest struct {
	Email          string `json:"email" binding:"required,email,max=190"`
	Password       string `json:"password" binding:"required,max=128"`
	TurnstileToken string `json:"turnstile_token"`
}

type ForgotPasswordRequest struct {
	Email          string `json:"email" binding:"required,email,max=190"`
	TurnstileToken string `json:"turnstile_token"`
}

type ResetPasswordRequest struct {
	Token       string `json:"token" binding:"required,min=16,max=255"`
	NewPassword string `json:"new_password" binding:"required,min=10,max=128"`
}

type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password" binding:"required,max=128"`
	NewPassword     string `json:"new_password" binding:"required,min=10,max=128"`
}

type ExchangeSSOTicketRequest struct {
	Ticket string `json:"ticket" binding:"required,min=16,max=255"`
}

type CreateSSOTicketRequest struct {
	Target string `json:"target" binding:"omitempty,oneof=webmail"`
}

type AuthUserSummary struct {
	ID                   uint64  `json:"id"`
	Role                 string  `json:"role"`
	Name                 string  `json:"name"`
	Email                string  `json:"email"`
	IsActive             bool    `json:"is_active"`
	MustChangePassword   bool    `json:"must_change_password"`
	TwoFactorEnabled     bool    `json:"two_factor_enabled"`
	TwoFactorEmail       string  `json:"two_factor_email,omitempty"`
	MailPolicyAcceptedAt *string `json:"mail_policy_accepted_at"`
	MemberID             *uint64 `json:"member_id,omitempty"`
	MemberSlug           string  `json:"member_slug,omitempty"`
}

type LoginResponse struct {
	User           *AuthUserSummary `json:"user,omitempty"`
	CSRFToken      string           `json:"csrf_token,omitempty"`
	Requires2FA    bool             `json:"requires_2fa,omitempty"`
	ChallengeToken string           `json:"challenge_token,omitempty"`
	MaskedEmail    string           `json:"masked_email,omitempty"`
}

type Verify2FALoginRequest struct {
	ChallengeToken string `json:"challenge_token" binding:"required,min=16,max=2048"`
	Code           string `json:"code" binding:"required,min=6,max=20"`
}

type Resend2FALoginRequest struct {
	ChallengeToken string `json:"challenge_token" binding:"required,min=16,max=2048"`
}

type SendEnable2FACodeRequest struct {
	Email string `json:"email" binding:"required,email,max=190"`
}

type Enable2FARequest struct {
	Code string `json:"code" binding:"required,min=6,max=12"`
}

type Disable2FARequest struct {
	Password string `json:"password" binding:"required,max=128"`
}

type RegenerateRecoveryCodesRequest struct {
	Password string `json:"password" binding:"required,max=128"`
}
