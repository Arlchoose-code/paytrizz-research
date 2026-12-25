package services

import (
	"errors"
	"fmt"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	AccessTokenIssuer = "paytrizz-research-access"
	TwoFactorIssuer   = "paytrizz-research-2fa"
	AccessTokenTTL    = 15 * time.Minute
	TwoFactorTTL      = 10 * time.Minute
	RefreshTokenTTL   = 7 * 24 * time.Hour
	SSOTicketTTL      = 2 * time.Minute
)

type TwoFactorClaims struct {
	UserID  uint64 `json:"uid"`
	Purpose string `json:"purpose"`
	jwt.RegisteredClaims
}

type AccessClaims struct {
	UserID uint64          `json:"uid"`
	Role   models.UserRole `json:"role"`
	Email  string          `json:"email"`
	jwt.RegisteredClaims
}

type TokenService struct {
	db *gorm.DB
}

func NewTokenService(db *gorm.DB) *TokenService {
	return &TokenService{db: db}
}

func (s *TokenService) GenerateAccessToken(user *models.User) (string, error) {
	now := time.Now()
	claims := AccessClaims{
		UserID: user.ID,
		Role:   user.Role,
		Email:  user.Email,
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    AccessTokenIssuer,
			Subject:   fmt.Sprintf("%d", user.ID),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(AccessTokenTTL)),
			ID:        uuid.NewString(),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(config.AppConfig.JWTSecret))
}

func (s *TokenService) ValidateAccessToken(tokenStr string) (*AccessClaims, error) {
	claims := &AccessClaims{}
	token, err := jwt.ParseWithClaims(
		tokenStr,
		claims,
		func(t *jwt.Token) (interface{}, error) {
			if t.Method != jwt.SigningMethodHS256 {
				return nil, errors.New("unexpected signing algorithm")
			}
			return []byte(config.AppConfig.JWTSecret), nil
		},
		jwt.WithValidMethods([]string{"HS256"}),
		jwt.WithIssuer(AccessTokenIssuer),
	)
	if err != nil || !token.Valid {
		return nil, errors.New("invalid or expired token")
	}
	return claims, nil
}

// Generate2FAChallengeToken issues a short-lived signed JWT used solely to complete a 2FA login challenge.
func (s *TokenService) Generate2FAChallengeToken(userID uint64) (string, error) {
	now := time.Now()
	claims := TwoFactorClaims{
		UserID:  userID,
		Purpose: "2fa_challenge",
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    TwoFactorIssuer,
			Subject:   fmt.Sprintf("%d", userID),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(TwoFactorTTL)),
			ID:        uuid.NewString(),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(config.AppConfig.JWTSecret))
}

// Parse2FAChallengeToken validates a 2FA challenge token and returns the user ID.
func (s *TokenService) Parse2FAChallengeToken(tokenStr string) (uint64, error) {
	claims := &TwoFactorClaims{}
	token, err := jwt.ParseWithClaims(
		tokenStr,
		claims,
		func(t *jwt.Token) (interface{}, error) {
			if t.Method != jwt.SigningMethodHS256 {
				return nil, errors.New("unexpected signing algorithm")
			}
			return []byte(config.AppConfig.JWTSecret), nil
		},
		jwt.WithValidMethods([]string{"HS256"}),
		jwt.WithIssuer(TwoFactorIssuer),
	)
	if err != nil || !token.Valid || claims.Purpose != "2fa_challenge" || claims.UserID == 0 {
		return 0, errors.New("invalid or expired 2FA challenge token")
	}
	return claims.UserID, nil
}

func (s *TokenService) IssueRefreshToken(userID uint64, familyID, userAgent, ip string) (string, error) {
	if familyID == "" {
		familyID = uuid.NewString()
	}
	raw, err := helpers.GenerateURLSafeToken(32)
	if err != nil {
		return "", err
	}
	rec := models.RefreshToken{
		UserID:    userID,
		FamilyID:  familyID,
		TokenHash: helpers.SHA256Hex(raw),
		UserAgent: helpers.TruncateRunes(userAgent, 480),
		IP:        ip,
		ExpiresAt: time.Now().Add(RefreshTokenTTL),
	}
	if err := s.db.Create(&rec).Error; err != nil {
		return "", err
	}
	return raw, nil
}

// RotateRefreshToken atomically rotates refresh tokens and revokes the family on reuse.
func (s *TokenService) RotateRefreshToken(rawToken, userAgent, ip string) (*models.User, string, string, error) {
	tokenHash := helpers.SHA256Hex(rawToken)
	var user models.User
	var newAccess, newRefresh string

	err := s.db.Transaction(func(tx *gorm.DB) error {
		var rt models.RefreshToken
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("token_hash = ?", tokenHash).First(&rt).Error; err != nil {
			return errors.New("invalid refresh token")
		}

		now := time.Now()
		if rt.RevokedAt != nil {
			// Reuse detected: revoke entire family!
			_ = tx.Model(&models.RefreshToken{}).
				Where("family_id = ? AND revoked_at IS NULL", rt.FamilyID).
				Update("revoked_at", now).Error
			return errors.New("refresh token reuse detected; please sign in again")
		}
		if now.After(rt.ExpiresAt) {
			return errors.New("refresh token expired")
		}

		if err := tx.First(&user, rt.UserID).Error; err != nil || !user.IsActive {
			return errors.New("account is inactive")
		}

		if err := tx.Model(&rt).Update("revoked_at", now).Error; err != nil {
			return err
		}

		nextRaw, err := helpers.GenerateURLSafeToken(32)
		if err != nil {
			return err
		}
		nextRec := models.RefreshToken{
			UserID:    user.ID,
			FamilyID:  rt.FamilyID,
			TokenHash: helpers.SHA256Hex(nextRaw),
			UserAgent: helpers.TruncateRunes(userAgent, 480),
			IP:        ip,
			ExpiresAt: now.Add(RefreshTokenTTL),
		}
		if err := tx.Create(&nextRec).Error; err != nil {
			return err
		}

		acc, err := s.GenerateAccessToken(&user)
		if err != nil {
			return err
		}
		newAccess = acc
		newRefresh = nextRaw
		return nil
	})
	if err != nil {
		return nil, "", "", err
	}
	return &user, newAccess, newRefresh, nil
}

func (s *TokenService) RevokeRefreshToken(rawToken string) {
	if rawToken == "" {
		return
	}
	now := time.Now()
	s.db.Model(&models.RefreshToken{}).
		Where("token_hash = ? AND revoked_at IS NULL", helpers.SHA256Hex(rawToken)).
		Update("revoked_at", now)
}

func (s *TokenService) RevokeAllUserSessions(tx *gorm.DB, userID uint64) error {
	db := s.db
	if tx != nil {
		db = tx
	}
	now := time.Now()
	return db.Model(&models.RefreshToken{}).
		Where("user_id = ? AND revoked_at IS NULL", userID).
		Update("revoked_at", now).Error
}

// CreateSSOTicket stores a DB-backed opaque single-use SSO ticket (never a reusable JWT!).
func (s *TokenService) CreateSSOTicket(userID uint64, target string) (string, time.Time, error) {
	if target == "" {
		target = "webmail"
	}
	raw, err := helpers.GenerateURLSafeToken(32)
	if err != nil {
		return "", time.Time{}, err
	}
	exp := time.Now().Add(SSOTicketTTL)
	rec := models.SSOTicket{
		UserID:    userID,
		TokenHash: helpers.SHA256Hex(raw),
		Target:    target,
		ExpiresAt: exp,
	}
	if err := s.db.Create(&rec).Error; err != nil {
		return "", time.Time{}, err
	}
	return raw, exp, nil
}

// ConsumeSSOTicket atomically redeems a single-use SSO ticket, enforcing active & password-changed state.
func (s *TokenService) ConsumeSSOTicket(rawTicket string) (*models.User, error) {
	tokenHash := helpers.SHA256Hex(rawTicket)
	var user models.User

	err := s.db.Transaction(func(tx *gorm.DB) error {
		now := time.Now()
		res := tx.Model(&models.SSOTicket{}).
			Where("token_hash = ? AND used_at IS NULL AND expires_at > ?", tokenHash, now).
			Update("used_at", now)
		if res.Error != nil || res.RowsAffected != 1 {
			return errors.New("invalid or expired SSO ticket")
		}

		var ticket models.SSOTicket
		if err := tx.Where("token_hash = ?", tokenHash).First(&ticket).Error; err != nil {
			return errors.New("invalid SSO ticket")
		}
		if err := tx.First(&user, ticket.UserID).Error; err != nil || !user.IsActive {
			return errors.New("account is inactive")
		}
		if user.MustChangePassword {
			return errors.New("password change required before accessing webmail")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &user, nil
}
