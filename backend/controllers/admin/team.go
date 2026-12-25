package admin

import (
	"fmt"
	"net/http"
	"strconv"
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

type TeamController struct {
	db             *gorm.DB
	authService    *services.AuthService
	tokenService   *services.TokenService
	slugService    *services.SlugService
	mailboxService *services.MailboxService
	outboxService  *services.EmailOutboxService
	uploadService  *services.UploadService
	revalidateSvc  *services.RevalidateService
	auditService   *services.AuditService
}

func NewTeamController(
	db *gorm.DB,
	authService *services.AuthService,
	tokenService *services.TokenService,
	slugService *services.SlugService,
	mailboxService *services.MailboxService,
	outboxService *services.EmailOutboxService,
	uploadService *services.UploadService,
	revalidateSvc *services.RevalidateService,
	auditService *services.AuditService,
) *TeamController {
	return &TeamController{
		db:             db,
		authService:    authService,
		tokenService:   tokenService,
		slugService:    slugService,
		mailboxService: mailboxService,
		outboxService:  outboxService,
		uploadService:  uploadService,
		revalidateSvc:  revalidateSvc,
		auditService:   auditService,
	}
}

func (ctrl *TeamController) Index(c *gin.Context) {
	page, perPage, offset := helpers.ParsePagination(c, 20)
	q := ctrl.db.Model(&models.TeamMember{}).
		Preload("User").
		Preload("AvatarMedia").
		Preload("Links", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") })

	if search := c.Query("search"); search != "" {
		term := "%" + helpers.EscapeLike(search) + "%"
		q = q.Joins("LEFT JOIN users u ON u.id = team_members.user_id").
			Where("(team_members.name LIKE ? OR team_members.role_title LIKE ? OR u.email LIKE ?)", term, term, term)
	}
	var total int64
	q.Count(&total)
	var items []models.TeamMember
	if err := q.Order("team_members.sort_order ASC, team_members.id DESC").Offset(offset).Limit(perPage).Find(&items).Error; err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to load team members")
		return
	}

	// Attach mailbox addresses
	type row struct {
		models.TeamMember
		Email              string           `json:"email"`
		Role               string           `json:"role"`
		IsActive           bool             `json:"is_active"`
		MustChangePassword bool             `json:"must_change_password"`
		LastLoginAt        *time.Time       `json:"last_login_at"`
		Mailboxes          []models.Mailbox `json:"mailboxes"`
	}
	out := make([]row, len(items))
	for i, it := range items {
		var boxes []models.Mailbox
		ctrl.db.Where("owner_type = ? AND user_id = ?", models.MailboxOwnerMember, it.UserID).Find(&boxes)
		r := row{TeamMember: it, Mailboxes: boxes}
		if it.User != nil {
			r.Email = it.User.Email
			r.Role = string(it.User.Role)
			r.IsActive = it.User.IsActive
			r.MustChangePassword = it.User.MustChangePassword
			r.LastLoginAt = it.User.LastLoginAt
		}
		r.User = nil
		out[i] = r
	}
	helpers.RespondPaginated(c, "Get team members success", helpers.BuildPaginated(page, perPage, total, out))
}

func (ctrl *TeamController) Store(c *gin.Context) {
	var req structs.CreateTeamMemberRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	cleanEmail := strings.ToLower(strings.TrimSpace(req.Email))
	var exists int64
	ctrl.db.Model(&models.User{}).Where("email = ?", cleanEmail).Count(&exists)
	if exists > 0 {
		helpers.RespondError(c, http.StatusConflict, "An account with this email already exists")
		return
	}

	tempPass := ""
	if req.Password != nil && *req.Password != "" {
		tempPass = *req.Password
	} else {
		gen, err := helpers.GenerateSecurePassword(16)
		if err != nil {
			helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate temporary password")
			return
		}
		tempPass = gen
	}
	hash, err := ctrl.authService.HashPassword(tempPass)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to hash password")
		return
	}

	role := models.RoleMember
	if req.Role == string(models.RoleAdmin) {
		role = models.RoleAdmin
	}
	isPublished := true
	if req.IsPublished != nil {
		isPublished = *req.IsPublished
	}
	isFeatured := false
	if req.IsFeatured != nil {
		isFeatured = *req.IsFeatured
	}

	slug, err := ctrl.slugService.GenerateUniqueSlug("team_members", req.Name, nil)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate profile slug")
		return
	}
	actorID, _ := helpers.GetUserID(c)

	var user models.User
	var member models.TeamMember
	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		user = models.User{
			Role:               role,
			Name:               helpers.StripCRLF(req.Name),
			Email:              cleanEmail,
			PasswordHash:       hash,
			IsActive:           true,
			MustChangePassword: true,
			CreatedByID:        &actorID,
		}
		if err := tx.Create(&user).Error; err != nil {
			return err
		}
		member = models.TeamMember{
			UserID:      user.ID,
			Slug:        slug,
			Name:        helpers.StripCRLF(req.Name),
			RoleTitle:   helpers.StripCRLF(req.RoleTitle),
			FocusArea:   helpers.StripCRLF(req.FocusArea),
			Bio:         helpers.SanitizeHTML(strings.TrimSpace(req.Bio)),
			Skills:      cleanAdminSkills(req.Skills),
			Location:    helpers.StripCRLF(req.Location),
			IsPublished: isPublished,
			IsFeatured:  isFeatured,
			SortOrder:   req.SortOrder,
		}
		return tx.Create(&member).Error
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to create team member")
		return
	}

	// Optional auto-provision @paytrizz.com mailbox for either member or admin
	var createdBox *models.Mailbox
	var boxWarning string
	if local := strings.TrimSpace(req.AutoMailboxLocal); local != "" {
		ownerType := models.MailboxOwnerMember
		var ownerUID *uint64 = &user.ID
		if role == models.RoleAdmin {
			ownerType = models.MailboxOwnerCompany
			ownerUID = nil
		}
		box, berr := ctrl.mailboxService.CreateMailbox(actorID, ownerType, ownerUID, local, member.Name, "#FCCF00", true, c.ClientIP(), c.GetHeader("User-Agent"))
		if berr != nil {
			boxWarning = berr.Error()
		} else {
			createdBox = box
		}
	}

	// Enqueue welcome credentials email (worker will redact plaintext password right after send!)
	loginURL := "http://localhost:3000/login"
	if config.AppConfig != nil && config.AppConfig.FrontendURL != "" {
		loginURL = strings.TrimRight(config.AppConfig.FrontendURL, "/") + "/login"
	}
	userType := "user"
	_, _ = ctrl.outboxService.SendTemplated("member_welcome_credentials", user.Email, &user.Name, map[string]string{
		"name":             user.Name,
		"email":            user.Email,
		"initial_password": tempPass,
		"login_url":        loginURL,
	}, nil, &userType, &user.ID)

	ctrl.auditService.LogContext(c, "team", "create", "team_member", &member.ID, fmt.Sprintf("Created member %s (%s)", member.Name, user.Email), nil)
	ctrl.revalidateSvc.QueueTag("team", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)

	helpers.RespondSuccess(c, http.StatusCreated, "Team member created and welcome credentials queued", gin.H{
		"member":             member,
		"email":              user.Email,
		"role":               user.Role,
		"temporary_password": tempPass, // One-time copy modal in Admin UI (never persisted plaintext!)
		"mailbox":            createdBox,
		"mailbox_warning":    boxWarning,
	})
}

func (ctrl *TeamController) Show(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid member ID")
		return
	}
	var m models.TeamMember
	if err := ctrl.db.
		Preload("User").
		Preload("AvatarMedia").
		Preload("CVMedia").
		Preload("Experiences", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Educations", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Certificates", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Certificates.Media").
		Preload("Links", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		First(&m, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Team member not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get team member success", m)
}

func (ctrl *TeamController) Update(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid member ID")
		return
	}
	var m models.TeamMember
	if err := ctrl.db.Preload("User").First(&m, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Team member not found")
		return
	}
	var req structs.UpdateTeamMemberRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if req.Name != nil && *req.Name != "" && *req.Name != m.Name {
			if slug, serr := ctrl.slugService.GenerateUniqueSlug("team_members", *req.Name, &m.ID); serr == nil {
				m.Slug = slug
			}
			m.Name = helpers.StripCRLF(*req.Name)
			tx.Model(&models.User{}).Where("id = ?", m.UserID).Update("name", m.Name)
		}
		if req.RoleTitle != nil {
			m.RoleTitle = helpers.StripCRLF(*req.RoleTitle)
		}
		if req.FocusArea != nil {
			m.FocusArea = helpers.StripCRLF(*req.FocusArea)
		}
		if req.Bio != nil {
			m.Bio = helpers.SanitizeHTML(strings.TrimSpace(*req.Bio))
		}
		if req.Skills != nil {
			m.Skills = cleanAdminSkills(*req.Skills)
		}
		if req.Location != nil {
			m.Location = helpers.StripCRLF(*req.Location)
		}
		if req.AvatarMediaID != nil {
			if *req.AvatarMediaID == 0 {
				m.AvatarMediaID = nil
			} else {
				m.AvatarMediaID = req.AvatarMediaID
			}
		}
		if req.CVMediaID != nil {
			if *req.CVMediaID == 0 {
				m.CVMediaID = nil
			} else {
				m.CVMediaID = req.CVMediaID
			}
		}
		if req.IsCVPublic != nil {
			m.IsCVPublic = *req.IsCVPublic
		}
		if req.IsPublished != nil {
			m.IsPublished = *req.IsPublished
		}
		if req.IsFeatured != nil {
			m.IsFeatured = *req.IsFeatured
		}
		if req.SortOrder != nil {
			m.SortOrder = *req.SortOrder
		}
		if err := tx.Save(&m).Error; err != nil {
			return err
		}
		if req.Role != nil {
			if err := tx.Model(&models.User{}).Where("id = ?", m.UserID).Update("role", *req.Role).Error; err != nil {
				return err
			}
		}
		if req.IsActive != nil {
			if err := tx.Model(&models.User{}).Where("id = ?", m.UserID).Update("is_active", *req.IsActive).Error; err != nil {
				return err
			}
			if !*req.IsActive {
				if err := ctrl.tokenService.RevokeAllUserSessions(tx, m.UserID); err != nil {
					return err
				}
			}
		}
		if err := syncMemberChildren(tx, m.ID, req.Experiences, req.Educations, req.Certificates, req.Links); err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, err.Error())
		return
	}

	if m.CVMediaID != nil && *m.CVMediaID > 0 && ctrl.uploadService != nil {
		targetVis := models.MediaVisibilityPrivate
		if m.IsCVPublic {
			targetVis = models.MediaVisibilityPublic
		}
		if updatedCV, verr := ctrl.uploadService.SetMediaVisibility(*m.CVMediaID, targetVis); verr == nil {
			m.CVMedia = updatedCV
		}
	}

	ctrl.auditService.LogContext(c, "team", "update", "team_member", &m.ID, fmt.Sprintf("Updated member %s", m.Name), nil)
	ctrl.revalidateSvc.QueueTag("team", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Team member updated", m)
}

func (ctrl *TeamController) Destroy(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid member ID")
		return
	}
	actorID, _ := helpers.GetUserID(c)
	var m models.TeamMember
	if err := ctrl.db.Preload("User").First(&m, id).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Team member not found")
		return
	}
	if m.UserID == actorID {
		helpers.RespondError(c, http.StatusBadRequest, "You cannot delete your own account")
		return
	}

	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := ctrl.tokenService.RevokeAllUserSessions(tx, m.UserID); err != nil {
			return err
		}
		if m.User != nil {
			archived := fmt.Sprintf("%s.deleted.%d", m.User.Email, time.Now().Unix())
			if err := tx.Model(&models.User{}).Where("id = ?", m.UserID).Updates(map[string]interface{}{
				"email":     archived,
				"is_active": false,
			}).Error; err != nil {
				return err
			}
		}
		if err := tx.Delete(&m).Error; err != nil {
			return err
		}
		return tx.Delete(&models.User{}, m.UserID).Error
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to delete team member")
		return
	}

	ctrl.auditService.LogContext(c, "team", "delete", "team_member", &m.ID, fmt.Sprintf("Deleted member %s", m.Name), nil)
	ctrl.revalidateSvc.QueueTag("team", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Team member removed", nil)
}

func (ctrl *TeamController) ResetPassword(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid member ID")
		return
	}
	var m models.TeamMember
	if err := ctrl.db.Preload("User").First(&m, id).Error; err != nil || m.User == nil {
		helpers.RespondError(c, http.StatusNotFound, "Team member not found")
		return
	}
	var req structs.AdminResetPasswordRequest
	_ = c.ShouldBindJSON(&req)

	tempPass := ""
	if req.NewPassword != nil && *req.NewPassword != "" {
		tempPass = *req.NewPassword
	} else {
		gen, err := helpers.GenerateSecurePassword(16)
		if err != nil {
			helpers.RespondError(c, http.StatusInternalServerError, "Failed to generate password")
			return
		}
		tempPass = gen
	}
	hash, err := ctrl.authService.HashPassword(tempPass)
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to hash password")
		return
	}

	err = ctrl.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.User{}).Where("id = ?", m.UserID).Updates(map[string]interface{}{
			"password_hash":        hash,
			"must_change_password": true,
		}).Error; err != nil {
			return err
		}
		return ctrl.tokenService.RevokeAllUserSessions(tx, m.UserID)
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to reset password")
		return
	}

	loginURL := "http://localhost:3000/login"
	if config.AppConfig != nil && config.AppConfig.FrontendURL != "" {
		loginURL = strings.TrimRight(config.AppConfig.FrontendURL, "/") + "/login"
	}
	ut := "user"
	_, _ = ctrl.outboxService.SendTemplated("admin_password_reset", m.User.Email, &m.User.Name, map[string]string{
		"name":             m.User.Name,
		"email":            m.User.Email,
		"initial_password": tempPass,
		"login_url":        loginURL,
	}, nil, &ut, &m.User.ID)

	ctrl.auditService.LogContext(c, "team", "reset_password", "team_member", &m.ID, fmt.Sprintf("Reset password and revoked sessions for %s", m.User.Email), nil)
	helpers.RespondSuccess(c, http.StatusOK, "Password reset, sessions revoked, and email queued", gin.H{
		"temporary_password": tempPass,
	})
}

func cleanAdminSkills(raw []string) models.StringList {
	seen := map[string]bool{}
	out := models.StringList{}
	for _, s := range raw {
		v := helpers.StripCRLF(s)
		if v == "" || len(v) > 60 {
			continue
		}
		low := strings.ToLower(v)
		if seen[low] {
			continue
		}
		seen[low] = true
		out = append(out, v)
	}
	return out
}

func syncMemberChildren(tx *gorm.DB, memberID uint64, exps *[]structs.MemberExperienceInput, edus *[]structs.MemberEducationInput, certs *[]structs.MemberCertificateInput, links *[]structs.MemberLinkInput) error {
	if exps != nil {
		if err := tx.Where("member_id = ?", memberID).Delete(&models.MemberExperience{}).Error; err != nil {
			return err
		}
		for i, e := range *exps {
			rec := models.MemberExperience{
				MemberID:    memberID,
				Company:     helpers.StripCRLF(e.Company),
				Position:    helpers.StripCRLF(e.Position),
				Location:    helpers.StripCRLF(e.Location),
				StartDate:   parseOptDate(e.StartDate),
				EndDate:     parseOptDate(e.EndDate),
				IsCurrent:   e.IsCurrent,
				Description: strings.TrimSpace(e.Description),
				SortOrder:   i,
			}
			if err := tx.Create(&rec).Error; err != nil {
				return err
			}
		}
	}
	if edus != nil {
		if err := tx.Where("member_id = ?", memberID).Delete(&models.MemberEducation{}).Error; err != nil {
			return err
		}
		for i, e := range *edus {
			rec := models.MemberEducation{
				MemberID:     memberID,
				Institution:  helpers.StripCRLF(e.Institution),
				Degree:       helpers.StripCRLF(e.Degree),
				FieldOfStudy: helpers.StripCRLF(e.FieldOfStudy),
				StartYear:    e.StartYear,
				EndYear:      e.EndYear,
				Description:  strings.TrimSpace(e.Description),
				SortOrder:    i,
			}
			if err := tx.Create(&rec).Error; err != nil {
				return err
			}
		}
	}
	if certs != nil {
		if err := tx.Where("member_id = ?", memberID).Delete(&models.MemberCertificate{}).Error; err != nil {
			return err
		}
		for i, ct := range *certs {
			if ct.CredentialURL != "" && !helpers.ValidateSafeURL(ct.CredentialURL, false, false) {
				return fmt.Errorf("invalid credential URL")
			}
			rec := models.MemberCertificate{
				MemberID:      memberID,
				Title:         helpers.StripCRLF(ct.Title),
				Issuer:        helpers.StripCRLF(ct.Issuer),
				IssuedAt:      parseOptDate(ct.IssuedAt),
				ExpiresAt:     parseOptDate(ct.ExpiresAt),
				CredentialURL: strings.TrimSpace(ct.CredentialURL),
				MediaID:       ct.MediaID,
				SortOrder:     i,
			}
			if err := tx.Create(&rec).Error; err != nil {
				return err
			}
		}
	}
	if links != nil {
		if err := tx.Where("member_id = ?", memberID).Delete(&models.MemberLink{}).Error; err != nil {
			return err
		}
		for i, l := range *links {
			if !helpers.ValidateSafeURL(l.URL, false, false) {
				return fmt.Errorf("invalid link URL scheme")
			}
			rec := models.MemberLink{
				MemberID:  memberID,
				Platform:  l.Platform,
				Label:     helpers.StripCRLF(l.Label),
				URL:       strings.TrimSpace(l.URL),
				SortOrder: i,
			}
			if err := tx.Create(&rec).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func parseOptDate(raw *string) *time.Time {
	if raw == nil || strings.TrimSpace(*raw) == "" {
		return nil
	}
	t, err := time.Parse("2006-01-02", strings.TrimSpace(*raw))
	if err != nil {
		return nil
	}
	return &t
}
