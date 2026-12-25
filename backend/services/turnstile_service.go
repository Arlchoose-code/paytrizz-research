package services

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

type TurnstileService struct {
	db     *gorm.DB
	client *http.Client
}

func NewTurnstileService(db *gorm.DB) *TurnstileService {
	return &TurnstileService{
		db:     db,
		client: &http.Client{Timeout: 8 * time.Second},
	}
}

func (s *TurnstileService) IsEnabled() bool {
	var setting models.SiteSetting
	if err := s.db.Where("`key` = ?", "feature_turnstile").First(&setting).Error; err != nil {
		return false
	}
	v := strings.ToLower(helpers.CleanJSONString(setting.Value))
	return v == "true" || v == "1"
}

// VerifyToken checks the DB toggle feature_turnstile first; when enabled it fails closed if unconfigured.
func (s *TurnstileService) VerifyToken(token, remoteIP string) (bool, error) {
	if !s.IsEnabled() {
		return true, nil
	}
	cfg := config.AppConfig
	if cfg == nil || cfg.TurnstileSecretKey == "" {
		if cfg != nil && cfg.IsProduction() {
			return false, errors.New("verification service is enabled but unconfigured")
		}
		return true, nil
	}
	if strings.TrimSpace(token) == "" {
		return false, errors.New("please complete the verification challenge")
	}

	form := url.Values{}
	form.Set("secret", cfg.TurnstileSecretKey)
	form.Set("response", token)
	if remoteIP != "" {
		form.Set("remoteip", remoteIP)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://challenges.cloudflare.com/turnstile/v0/siteverify", strings.NewReader(form.Encode()))
	if err != nil {
		return false, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := s.client.Do(req)
	if err != nil {
		return false, errors.New("verification service temporarily unavailable")
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return false, errors.New("invalid verification response")
	}

	var parsed struct {
		Success  bool   `json:"success"`
		Hostname string `json:"hostname"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return false, errors.New("invalid verification payload")
	}
	if !parsed.Success {
		return false, errors.New("verification failed; please try again")
	}
	if len(cfg.TurnstileAllowedHostnames) > 0 && parsed.Hostname != "" {
		host := strings.ToLower(parsed.Hostname)
		allowed := false
		for _, h := range cfg.TurnstileAllowedHostnames {
			if host == h {
				allowed = true
				break
			}
		}
		if !allowed {
			return false, errors.New("verification hostname mismatch")
		}
	}
	return true, nil
}
