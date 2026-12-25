package structs

type MemberCertificateInput struct {
	Title         string  `json:"title" binding:"required,max=160"`
	Issuer        string  `json:"issuer" binding:"required,max=140"`
	IssuedAt      *string `json:"issued_at"`
	ExpiresAt     *string `json:"expires_at"`
	CredentialURL string  `json:"credential_url" binding:"max=500"`
	MediaID       *uint64 `json:"media_id"`
	SortOrder     int     `json:"sort_order"`
}
