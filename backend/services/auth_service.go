package services

import (
	"errors"
	"strings"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Dummy hash used to equalize login latency when user is missing/inactive.
var dummyBcryptHash = func() []byte {
	h, _ := bcrypt.GenerateFromPassword([]byte("dummy-timing-equalizer-secret"), 12)
	return h
}()

type AuthService struct {
	db           *gorm.DB
	tokenService *TokenService
	auditService *AuditService
}

func NewAuthService(db *gorm.DB, tokenService *TokenService, auditService *AuditService) *AuthService {
	return &AuthService{db: db, tokenService: tokenService, auditService: auditService}
}

func (s *AuthService) HashPassword(plain string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(plain), 12)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

func (s *AuthService) VerifyCredentials(email, password string) (*models.User, error) {
	cleanEmail := strings.ToLower(strings.TrimSpace(email))
	var user models.User
	err := s.db.Preload("TeamMember").Where("email = ?", cleanEmail).First(&user).Error
	if err != nil {
		_ = bcrypt.CompareHashAndPassword(dummyBcryptHash, []byte(password))
		return nil, errors.New("invalid email or password")
	}
	if !user.IsActive {
		_ = bcrypt.CompareHashAndPassword(dummyBcryptHash, []byte(password))
		return nil, errors.New("invalid email or password")
	}
	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
		return nil, errors.New("invalid email or password")
	}
	return &user, nil
}

func (s *AuthService) IssueSession(user *models.User, ip, userAgent string) (access, refresh, csrf string, isNewDevice bool, err error) {
	cleanUA := helpers.TruncateRunes(userAgent, 480)
	var totalPrior, matchingPrior int64
	s.db.Model(&models.RefreshToken{}).Where("user_id = ?", user.ID).Count(&totalPrior)
	if totalPrior > 0 {
		cutoff := time.Now().Add(-90 * 24 * time.Hour)
		s.db.Model(&models.RefreshToken{}).
			Where("user_id = ? AND ip = ? AND user_agent = ? AND created_at >= ?", user.ID, ip, cleanUA, cutoff).
			Count(&matchingPrior)
		if matchingPrior == 0 {
			isNewDevice = true
		}
	}

	access, err = s.tokenService.GenerateAccessToken(user)
	if err != nil {
		return "", "", "", false, err
	}
	refresh, err = s.tokenService.IssueRefreshToken(user.ID, "", userAgent, ip)
	if err != nil {
		return "", "", "", false, err
	}
	csrf, err = helpers.GenerateURLSafeToken(32)
	if err != nil {
		return "", "", "", false, err
	}

	now := time.Now()
	s.db.Model(user).Updates(map[string]interface{}{
		"last_login_at": now,
		"last_login_ip": ip,
	})
	s.auditService.Log(&user.ID, "auth", "login", "user", &user.ID, "User signed in", nil, ip, userAgent)
	return access, refresh, csrf, isNewDevice, nil
}

func (s *AuthService) Authenticate(email, password, ip, userAgent string) (*models.User, string, string, string, error) {
	user, err := s.VerifyCredentials(email, password)
	if err != nil {
		return nil, "", "", "", err
	}
	access, refresh, csrf, _, err := s.IssueSession(user, ip, userAgent)
	if err != nil {
		return nil, "", "", "", err
	}
	return user, access, refresh, csrf, nil
}

func (s *AuthService) ChangePassword(userID uint64, currentPassword, newPassword, currentRefreshHash string) (*models.User, error) {
	var user models.User
	if err := s.db.First(&user, userID).Error; err != nil {
		return nil, errors.New("user not found")
	}
	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(currentPassword)); err != nil {
		return nil, errors.New("current password is incorrect")
	}
	if currentPassword == newPassword {
		return nil, errors.New("new password must be different from the current password")
	}
	hash, err := s.HashPassword(newPassword)
	if err != nil {
		return nil, err
	}

	err = s.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&user).Updates(map[string]interface{}{
			"password_hash":        hash,
			"must_change_password": false,
		}).Error; err != nil {
			return err
		}
		// Revoke all other active sessions
		q := tx.Model(&models.RefreshToken{}).Where("user_id = ? AND revoked_at IS NULL", userID)
		if currentRefreshHash != "" {
			q = q.Where("token_hash <> ?", currentRefreshHash)
		}
		return q.Update("revoked_at", time.Now()).Error
	})
	if err != nil {
		return nil, err
	}
	user.MustChangePassword = false
	return &user, nil
}

func (s *AuthService) CreatePasswordResetToken(email string) (*models.User, string, error) {
	cleanEmail := strings.ToLower(strings.TrimSpace(email))
	var user models.User
	if err := s.db.Where("email = ? AND is_active = ?", cleanEmail, true).First(&user).Error; err != nil {
		return nil, "", nil // Do not leak whether account exists
	}
	raw, err := helpers.GenerateURLSafeToken(32)
	if err != nil {
		return nil, "", err
	}
	err = s.db.Transaction(func(tx *gorm.DB) error {
		now := time.Now()
		// Invalidate prior unused reset tokens
		_ = tx.Model(&models.PasswordResetToken{}).
			Where("user_id = ? AND used_at IS NULL", user.ID).
			Update("used_at", now).Error
		return tx.Create(&models.PasswordResetToken{
			UserID:    user.ID,
			TokenHash: helpers.SHA256Hex(raw),
			ExpiresAt: now.Add(60 * time.Minute),
		}).Error
	})
	if err != nil {
		return nil, "", err
	}
	return &user, raw, nil
}

// ResetPassword consumes a reset token atomically (TOCTOU-safe) and revokes all active sessions.
func (s *AuthService) ResetPassword(rawToken, newPassword string) (*models.User, error) {
	tokenHash := helpers.SHA256Hex(rawToken)
	hash, err := s.HashPassword(newPassword)
	if err != nil {
		return nil, err
	}
	var user models.User

	err = s.db.Transaction(func(tx *gorm.DB) error {
		var rec models.PasswordResetToken
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("token_hash = ?", tokenHash).First(&rec).Error; err != nil {
			return errors.New("invalid or expired password reset token")
		}
		now := time.Now()
		if rec.UsedAt != nil || now.After(rec.ExpiresAt) {
			return errors.New("invalid or expired password reset token")
		}
		if err := tx.Model(&rec).Update("used_at", now).Error; err != nil {
			return err
		}
		if err := tx.First(&user, rec.UserID).Error; err != nil || !user.IsActive {
			return errors.New("account is unavailable")
		}
		if err := tx.Model(&user).Updates(map[string]interface{}{
			"password_hash":        hash,
			"must_change_password": false,
		}).Error; err != nil {
			return err
		}
		return s.tokenService.RevokeAllUserSessions(tx, user.ID)
	})
	if err != nil {
		return nil, err
	}
	return &user, nil
}
