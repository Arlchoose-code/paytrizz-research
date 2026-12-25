package public

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type AuthController struct {
	db               *gorm.DB
	authService      *services.AuthService
	tokenService     *services.TokenService
	turnstileService *services.TurnstileService
	outboxService    *services.EmailOutboxService
	auditService     *services.AuditService
}

func NewAuthController(
	db *gorm.DB,
	authService *services.AuthService,
	tokenService *services.TokenService,
	turnstileService *services.TurnstileService,
	outboxService *services.EmailOutboxService,
	auditService *services.AuditService,
) *AuthController {
	return &AuthController{
		db:               db,
		authService:      authService,
		tokenService:     tokenService,
		turnstileService: turnstileService,
		outboxService:    outboxService,
		auditService:     auditService,
	}
}

func (ctrl *AuthController) setAuthCookies(c *gin.Context, access, refresh, csrf string) {
	secure := config.AppConfig != nil && config.AppConfig.IsProduction()
	domain := ""
	if config.AppConfig != nil && config.AppConfig.CookieDomain != "" {
		domain = config.AppConfig.CookieDomain
	}
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie("access_token", access, int(services.AccessTokenTTL.Seconds()), "/", domain, secure, true)
	c.SetCookie("refresh_token", refresh, int(services.RefreshTokenTTL.Seconds()), "/", domain, secure, true)
	c.SetCookie("csrf_token", csrf, int(services.RefreshTokenTTL.Seconds()), "/", domain, secure, false)
}

func (ctrl *AuthController) clearAuthCookies(c *gin.Context) {
	secure := config.AppConfig != nil && config.AppConfig.IsProduction()
	domain := ""
	if config.AppConfig != nil && config.AppConfig.CookieDomain != "" {
		domain = config.AppConfig.CookieDomain
	}
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie("access_token", "", -1, "/", domain, secure, true)
	c.SetCookie("refresh_token", "", -1, "/", domain, secure, true)
	c.SetCookie("csrf_token", "", -1, "/", domain, secure, false)
}

func (ctrl *AuthController) toSummary(u *models.User) structs.AuthUserSummary {
	var accepted *string
	if u.MailPolicyAcceptedAt != nil {
		s := u.MailPolicyAcceptedAt.Format(time.RFC3339)
		accepted = &s
	}
	sum := structs.AuthUserSummary{
		ID:                   u.ID,
		Role:                 string(u.Role),
		Name:                 u.Name,
		Email:                u.Email,
		IsActive:             u.IsActive,
		MustChangePassword:   u.MustChangePassword,
		TwoFactorEnabled:     u.TwoFactorEnabled,
		TwoFactorEmail:       u.TwoFactorEmail,
		MailPolicyAcceptedAt: accepted,
	}
	var tm models.TeamMember
	if err := ctrl.db.Select("id", "slug").Where("user_id = ?", u.ID).First(&tm).Error; err == nil {
		sum.MemberID = &tm.ID
		sum.MemberSlug = tm.Slug
	}
	return sum
}

func (ctrl *AuthController) sendNewDeviceAlert(user *models.User, ip, userAgent string) {
	if ctrl.outboxService == nil || user == nil {
		return
	}
	base := "http://localhost:3000"
	if config.AppConfig != nil && config.AppConfig.FrontendURL != "" {
		base = strings.TrimRight(config.AppConfig.FrontendURL, "/")
	}
	sessionsPath := "/portal/account"
	if user.Role == models.RoleAdmin {
		sessionsPath = "/admin/account"
	}
	target := user.Email
	if user.TwoFactorEnabled && user.TwoFactorEmail != "" {
		target = user.TwoFactorEmail
	}
	_, _ = ctrl.outboxService.SendTemplated("new_device_login", target, &user.Name, map[string]string{
		"name":         user.Name,
		"timestamp":    time.Now().Format("2006-01-02 15:04 MST"),
		"ip":           ip,
		"user_agent":   helpers.TruncateRunes(userAgent, 180),
		"sessions_url": base + sessionsPath,
	}, nil, ptrStr("user"), &user.ID)
}

func (ctrl *AuthController) createAndEmailOTP(user *models.User, purpose, targetEmail, ip string) error {
	code, err := helpers.GenerateNumericOTP(6)
	if err != nil {
		return err
	}
	now := time.Now()
	// Invalidate prior unused OTPs for same user+purpose
	ctrl.db.Model(&models.LoginOTP{}).
		Where("user_id = ? AND purpose = ? AND used_at IS NULL", user.ID, purpose).
		Update("used_at", now)
	rec := models.LoginOTP{
		UserID:      user.ID,
		Purpose:     purpose,
		TargetEmail: strings.ToLower(strings.TrimSpace(targetEmail)),
		CodeHash:    helpers.SHA256Hex(code),
		ExpiresAt:   now.Add(10 * time.Minute),
	}
	if err := ctrl.db.Create(&rec).Error; err != nil {
		return err
	}
	_, err = ctrl.outboxService.SendTemplated("login_2fa_otp", rec.TargetEmail, &user.Name, map[string]string{
		"name":            user.Name,
		"code":            code,
		"expires_minutes": "10",
		"ip":              ip,
	}, nil, ptrStr("user"), &user.ID)
	return err
}

func (ctrl *AuthController) verifyOTPOrRecovery(user *models.User, purpose, rawCode string) (bool, string) {
	code := strings.TrimSpace(rawCode)
	now := time.Now()
	// 1. Try 6-digit OTP
	var otp models.LoginOTP
	if err := ctrl.db.Where("user_id = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?", user.ID, purpose, now).
		Order("id DESC").First(&otp).Error; err == nil {
		if otp.Attempts >= 5 {
			return false, "Too many invalid attempts. Please request a new code."
		}
		if helpers.SHA256Hex(strings.ReplaceAll(code, " ", "")) == otp.CodeHash {
			ctrl.db.Model(&otp).Update("used_at", now)
			return true, ""
		}
		ctrl.db.Model(&otp).Update("attempts", otp.Attempts+1)
	}
	// 2. For login_2fa, allow single-use recovery code fallback
	if purpose == models.OTPPurposeLogin2FA && len(user.RecoveryCodesJSON) > 0 {
		var hashes []string
		if err := json.Unmarshal(user.RecoveryCodesJSON, &hashes); err == nil {
			candHash := helpers.SHA256Hex(helpers.NormalizeRecoveryCode(code))
			for idx, h := range hashes {
				if h == candHash {
					remaining := append(hashes[:idx], hashes[idx+1:]...)
					b, _ := json.Marshal(remaining)
					ctrl.db.Model(user).Update("recovery_codes_json", b)
					return true, ""
				}
			}
		}
	}
	return false, "Invalid or expired verification code"
}

func (ctrl *AuthController) Login(c *gin.Context) {
	var req structs.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if ok, err := ctrl.turnstileService.VerifyToken(req.TurnstileToken, c.ClientIP()); !ok || err != nil {
		msg := "Verification failed"
		if err != nil {
			msg = err.Error()
		}
		helpers.RespondError(c, http.StatusBadRequest, msg)
		return
	}

	user, err := ctrl.authService.VerifyCredentials(req.Email, req.Password)
	if err != nil {
		helpers.RespondError(c, http.StatusUnauthorized, err.Error())
		return
	}

	if user.TwoFactorEnabled {
		target := user.TwoFactorEmail
		if target == "" {
			target = user.Email
		}
		if err := ctrl.createAndEmailOTP(user, models.OTPPurposeLogin2FA, target, c.ClientIP()); err != nil {
			helpers.RespondError(c, http.StatusInternalServerError, "Failed to send verification code")
			return
		}
		chToken, err := ctrl.tokenService.Generate2FAChallengeToken(user.ID)
		if err != nil {
			helpers.RespondError(c, http.StatusInternalServerError, "Failed to create verification challenge")
			return
		}
		helpers.RespondSuccess(c, http.StatusOK, "Verification code sent to your email", structs.LoginResponse{
			Requires2FA:    true,
			ChallengeToken: chToken,
			MaskedEmail:    helpers.MaskEmail(target),
		})
		return
	}

	access, refresh, csrf, isNewDevice, err := ctrl.authService.IssueSession(user, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to issue session")
		return
	}
	if isNewDevice {
		ctrl.sendNewDeviceAlert(user, c.ClientIP(), c.GetHeader("User-Agent"))
	}
	ctrl.setAuthCookies(c, access, refresh, csrf)
	sum := ctrl.toSummary(user)
	helpers.RespondSuccess(c, http.StatusOK, "Signed in successfully", structs.LoginResponse{
		User:      &sum,
		CSRFToken: csrf,
	})
}

func (ctrl *AuthController) Verify2FALogin(c *gin.Context) {
	var req structs.Verify2FALoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	uid, err := ctrl.tokenService.Parse2FAChallengeToken(req.ChallengeToken)
	if err != nil {
		helpers.RespondError(c, http.StatusUnauthorized, err.Error())
		return
	}
	var user models.User
	if err := ctrl.db.First(&user, uid).Error; err != nil || !user.IsActive {
		helpers.RespondError(c, http.StatusUnauthorized, "Account unavailable")
		return
	}
	ok, errMsg := ctrl.verifyOTPOrRecovery(&user, models.OTPPurposeLogin2FA, req.Code)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, errMsg)
		return
	}
	access, refresh, csrf, isNewDevice, err := ctrl.authService.IssueSession(&user, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to issue session")
		return
	}
	if isNewDevice {
		ctrl.sendNewDeviceAlert(&user, c.ClientIP(), c.GetHeader("User-Agent"))
	}
	ctrl.setAuthCookies(c, access, refresh, csrf)
	sum := ctrl.toSummary(&user)
	helpers.RespondSuccess(c, http.StatusOK, "Signed in successfully", structs.LoginResponse{
		User:      &sum,
		CSRFToken: csrf,
	})
}

func (ctrl *AuthController) Resend2FALogin(c *gin.Context) {
	var req structs.Resend2FALoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	uid, err := ctrl.tokenService.Parse2FAChallengeToken(req.ChallengeToken)
	if err != nil {
		helpers.RespondError(c, http.StatusUnauthorized, err.Error())
		return
	}
	var user models.User
	if err := ctrl.db.First(&user, uid).Error; err != nil || !user.IsActive || !user.TwoFactorEnabled {
		helpers.RespondError(c, http.StatusUnauthorized, "Account unavailable")
		return
	}
	var last models.LoginOTP
	if err := ctrl.db.Where("user_id = ? AND purpose = ?", user.ID, models.OTPPurposeLogin2FA).
		Order("id DESC").First(&last).Error; err == nil {
		if time.Since(last.CreatedAt) < 30*time.Second {
			helpers.RespondError(c, http.StatusTooManyRequests, "Please wait 30 seconds before requesting another code")
			return
		}
	}
	target := user.TwoFactorEmail
	if target == "" {
		target = user.Email
	}
	if err := ctrl.createAndEmailOTP(&user, models.OTPPurposeLogin2FA, target, c.ClientIP()); err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to resend verification code")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "New verification code sent", gin.H{
		"masked_email": helpers.MaskEmail(target),
	})
}

func (ctrl *AuthController) SendEnable2FACode(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var req structs.SendEnable2FACodeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	var user models.User
	if err := ctrl.db.First(&user, uid).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "User not found")
		return
	}
	target := strings.ToLower(strings.TrimSpace(req.Email))
	if err := ctrl.createAndEmailOTP(&user, models.OTPPurposeEnable2FA, target, c.ClientIP()); err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to send verification code")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Verification code sent to "+helpers.MaskEmail(target), gin.H{
		"masked_email": helpers.MaskEmail(target),
	})
}

func (ctrl *AuthController) Enable2FA(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var req structs.Enable2FARequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	var user models.User
	if err := ctrl.db.First(&user, uid).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "User not found")
		return
	}
	var otp models.LoginOTP
	if err := ctrl.db.Where("user_id = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?", uid, models.OTPPurposeEnable2FA, time.Now()).
		Order("id DESC").First(&otp).Error; err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "No active verification code found. Please request a new code.")
		return
	}
	if otp.Attempts >= 5 {
		helpers.RespondError(c, http.StatusBadRequest, "Too many invalid attempts. Request a new code.")
		return
	}
	if helpers.SHA256Hex(strings.ReplaceAll(strings.TrimSpace(req.Code), " ", "")) != otp.CodeHash {
		ctrl.db.Model(&otp).Update("attempts", otp.Attempts+1)
		helpers.RespondError(c, http.StatusBadRequest, "Invalid verification code")
		return
	}
	plainCodes, hashes, err := helpers.GenerateRecoveryCodes(8)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate backup codes")
		return
	}
	hashJSON, _ := json.Marshal(hashes)
	now := time.Now()
	ctrl.db.Model(&otp).Update("used_at", now)
	ctrl.db.Model(&user).Updates(map[string]interface{}{
		"two_factor_enabled":  true,
		"two_factor_email":    otp.TargetEmail,
		"recovery_codes_json": hashJSON,
	})
	ctrl.auditService.LogContext(c, "auth", "enable_2fa", "user", &user.ID, "Enabled Email OTP 2FA ("+helpers.MaskEmail(otp.TargetEmail)+")", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Two-factor email verification enabled", gin.H{
		"two_factor_enabled": true,
		"two_factor_email":   otp.TargetEmail,
		"backup_codes":       plainCodes,
	})
}

func (ctrl *AuthController) Disable2FA(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var req structs.Disable2FARequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	var user models.User
	if err := ctrl.db.First(&user, uid).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "User not found")
		return
	}
	if _, err := ctrl.authService.VerifyCredentials(user.Email, req.Password); err != nil {
		helpers.RespondError(c, http.StatusUnauthorized, "Current password is incorrect")
		return
	}
	ctrl.db.Model(&user).Updates(map[string]interface{}{
		"two_factor_enabled":  false,
		"recovery_codes_json": nil,
	})
	ctrl.auditService.LogContext(c, "auth", "disable_2fa", "user", &user.ID, "Disabled Email OTP 2FA", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Two-factor email verification disabled", gin.H{
		"two_factor_enabled": false,
	})
}

func (ctrl *AuthController) RegenerateRecoveryCodes(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var req structs.RegenerateRecoveryCodesRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	var user models.User
	if err := ctrl.db.First(&user, uid).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "User not found")
		return
	}
	if _, err := ctrl.authService.VerifyCredentials(user.Email, req.Password); err != nil {
		helpers.RespondError(c, http.StatusUnauthorized, "Current password is incorrect")
		return
	}
	plainCodes, hashes, err := helpers.GenerateRecoveryCodes(8)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate backup codes")
		return
	}
	hashJSON, _ := json.Marshal(hashes)
	ctrl.db.Model(&user).Update("recovery_codes_json", hashJSON)
	ctrl.auditService.LogContext(c, "auth", "regenerate_2fa_codes", "user", &user.ID, "Regenerated 2FA backup codes", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Backup codes regenerated", gin.H{
		"backup_codes": plainCodes,
	})
}

func (ctrl *AuthController) Refresh(c *gin.Context) {
	raw, err := c.Cookie("refresh_token")
	if err != nil || raw == "" {
		helpers.RespondError(c, http.StatusUnauthorized, "Missing refresh token")
		return
	}
	user, access, refresh, err := ctrl.tokenService.RotateRefreshToken(raw, c.GetHeader("User-Agent"), c.ClientIP())
	if err != nil {
		ctrl.clearAuthCookies(c)
		helpers.RespondError(c, http.StatusUnauthorized, err.Error())
		return
	}
	csrf, _ := helpers.GenerateURLSafeToken(32)
	ctrl.setAuthCookies(c, access, refresh, csrf)
	sum := ctrl.toSummary(user)
	helpers.RespondSuccess(c, http.StatusOK, "Session refreshed", structs.LoginResponse{
		User:      &sum,
		CSRFToken: csrf,
	})
}

func (ctrl *AuthController) Logout(c *gin.Context) {
	if raw, err := c.Cookie("refresh_token"); err == nil && raw != "" {
		ctrl.tokenService.RevokeRefreshToken(raw)
	}
	ctrl.clearAuthCookies(c)
	helpers.RespondSuccess(c, http.StatusOK, "Signed out successfully", nil)
}

func (ctrl *AuthController) Me(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var user models.User
	if err := ctrl.db.First(&user, uid).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "User not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Authenticated user", ctrl.toSummary(&user))
}

func (ctrl *AuthController) ChangePassword(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var req structs.ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	curRefresh := ""
	if raw, err := c.Cookie("refresh_token"); err == nil && raw != "" {
		curRefresh = helpers.SHA256Hex(raw)
	}
	user, err := ctrl.authService.ChangePassword(uid, req.CurrentPassword, req.NewPassword, curRefresh)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	_, _ = ctrl.outboxService.SendTemplated("password_changed", user.Email, &user.Name, map[string]string{
		"name":      user.Name,
		"timestamp": time.Now().Format("2006-01-02 15:04 MST"),
		"ip":        c.ClientIP(),
	}, nil, ptrStr("user"), &user.ID)

	ctrl.auditService.LogContext(c, "auth", "change_password", "user", &user.ID, "Password changed successfully", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Password updated successfully", ctrl.toSummary(user))
}

func (ctrl *AuthController) AcceptMailPolicy(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	now := time.Now()
	if err := ctrl.db.Model(&models.User{}).Where("id = ?", uid).Update("mail_policy_accepted_at", now).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to accept mail policy")
		return
	}
	ctrl.auditService.LogContext(c, "auth", "accept_mail_policy", "user", &uid, "Accepted company mail & audit policy", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Mail policy accepted", gin.H{"mail_policy_accepted_at": now.Format(time.RFC3339)})
}

func (ctrl *AuthController) ForgotPassword(c *gin.Context) {
	var req structs.ForgotPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	if ok, err := ctrl.turnstileService.VerifyToken(req.TurnstileToken, c.ClientIP()); !ok || err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Verification failed")
		return
	}
	user, rawToken, err := ctrl.authService.CreatePasswordResetToken(req.Email)
	if err == nil && user != nil && rawToken != "" {
		base := "http://localhost:3000"
		if config.AppConfig != nil && config.AppConfig.FrontendURL != "" {
			base = config.AppConfig.FrontendURL
		}
		resetURL := fmt.Sprintf("%s/reset-password?token=%s", strings.TrimRight(base, "/"), rawToken)
		_, _ = ctrl.outboxService.SendTemplated("password_reset", user.Email, &user.Name, map[string]string{
			"name":      user.Name,
			"reset_url": resetURL,
		}, nil, ptrStr("user"), &user.ID)
	}
	helpers.RespondSuccess(c, http.StatusOK, "If an account matches that email, a reset link has been sent.", nil)
}

func (ctrl *AuthController) ResetPassword(c *gin.Context) {
	var req structs.ResetPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	user, err := ctrl.authService.ResetPassword(req.Token, req.NewPassword)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}
	_, _ = ctrl.outboxService.SendTemplated("password_changed", user.Email, &user.Name, map[string]string{
		"name":      user.Name,
		"timestamp": time.Now().Format("2006-01-02 15:04 MST"),
		"ip":        c.ClientIP(),
	}, nil, ptrStr("user"), &user.ID)
	helpers.RespondSuccess(c, http.StatusOK, "Password reset successfully. Please sign in with your new password.", nil)
}

func (ctrl *AuthController) GetSessions(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	curHash := ""
	if raw, err := c.Cookie("refresh_token"); err == nil && raw != "" {
		curHash = helpers.SHA256Hex(raw)
	}
	var tokens []models.RefreshToken
	ctrl.db.Where("user_id = ? AND revoked_at IS NULL AND expires_at > ?", uid, time.Now()).
		Order("created_at DESC").Find(&tokens)

	resp := make([]structs.RefreshTokenResponse, len(tokens))
	for i, t := range tokens {
		resp[i] = structs.RefreshTokenResponse{
			ID:        t.ID,
			UserAgent: t.UserAgent,
			IP:        t.IP,
			IsCurrent: curHash != "" && t.TokenHash == curHash,
			ExpiresAt: t.ExpiresAt,
			CreatedAt: t.CreatedAt,
		}
	}
	helpers.RespondSuccess(c, http.StatusOK, "Active sessions", resp)
}

func (ctrl *AuthController) RevokeSession(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var id uint64
	if _, err := fmt.Sscanf(c.Param("id"), "%d", &id); err != nil || id == 0 {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid session ID")
		return
	}
	res := ctrl.db.Model(&models.RefreshToken{}).
		Where("id = ? AND user_id = ? AND revoked_at IS NULL", id, uid).
		Update("revoked_at", time.Now())
	if res.Error != nil || res.RowsAffected == 0 {
		helpers.RespondError(c, http.StatusNotFound, "Session not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Session revoked", nil)
}

func (ctrl *AuthController) RevokeOtherSessions(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	raw, err := c.Cookie("refresh_token")
	if err != nil || raw == "" {
		helpers.RespondError(c, http.StatusBadRequest, "Current session cookie is required to revoke other sessions")
		return
	}
	curHash := helpers.SHA256Hex(raw)
	ctrl.db.Model(&models.RefreshToken{}).
		Where("user_id = ? AND token_hash <> ? AND revoked_at IS NULL", uid, curHash).
		Update("revoked_at", time.Now())
	helpers.RespondSuccess(c, http.StatusOK, "Other sessions revoked", nil)
}

func (ctrl *AuthController) CreateSSOTicket(c *gin.Context) {
	uid, ok := helpers.GetUserID(c)
	if !ok {
		helpers.RespondError(c, http.StatusUnauthorized, "Unauthorized")
		return
	}
	var req structs.CreateSSOTicketRequest
	_ = c.ShouldBindJSON(&req)
	target := req.Target
	if target == "" {
		target = "webmail"
	}
	raw, exp, err := ctrl.tokenService.CreateSSOTicket(uid, target)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create SSO ticket")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "SSO ticket created", structs.SSOTicketResponse{
		Ticket:    raw,
		Target:    target,
		ExpiresAt: exp,
	})
}

func (ctrl *AuthController) ExchangeSSOTicket(c *gin.Context) {
	var req structs.ExchangeSSOTicketRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	user, err := ctrl.tokenService.ConsumeSSOTicket(req.Ticket)
	if err != nil {
		helpers.RespondError(c, http.StatusUnauthorized, err.Error())
		return
	}
	access, err := ctrl.tokenService.GenerateAccessToken(user)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to issue session")
		return
	}
	refresh, err := ctrl.tokenService.IssueRefreshToken(user.ID, "", c.GetHeader("User-Agent"), c.ClientIP())
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to issue refresh token")
		return
	}
	csrf, _ := helpers.GenerateURLSafeToken(32)
	ctrl.setAuthCookies(c, access, refresh, csrf)
	sum := ctrl.toSummary(user)
	helpers.RespondSuccess(c, http.StatusOK, "SSO login successful", structs.LoginResponse{
		User:      &sum,
		CSRFToken: csrf,
	})
}

func ptrStr(s string) *string { return &s }
