package portal

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ProfileController struct {
	db            *gorm.DB
	slugService   *services.SlugService
	uploadService *services.UploadService
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
}

func NewProfileController(db *gorm.DB, slugSvc *services.SlugService, uploadSvc *services.UploadService, revSvc *services.RevalidateService, auditSvc *services.AuditService) *ProfileController {
	return &ProfileController{db: db, slugService: slugSvc, uploadService: uploadSvc, revalidateSvc: revSvc, auditService: auditSvc}
}

func (ctrl *ProfileController) Show(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	var m models.TeamMember
	if err := ctrl.db.
		Preload("AvatarMedia").
		Preload("CVMedia").
		Preload("Experiences", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Educations", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Certificates", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Preload("Certificates.Media").
		Preload("Links", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort_order ASC") }).
		Where("user_id = ?", uid).First(&m).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Member profile not found")
		return
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get profile success", m)
}

func (ctrl *ProfileController) verifyMediaOwner(tx *gorm.DB, mediaID *uint64, uid uint64, isAdmin bool, currentID *uint64) error {
	if mediaID == nil || *mediaID == 0 || (currentID != nil && *currentID == *mediaID) {
		return nil
	}
	var m models.Media
	if err := tx.First(&m, *mediaID).Error; err != nil {
		return fmt.Errorf("media not found")
	}
	if !isAdmin && (m.UploadedByID == nil || *m.UploadedByID != uid) {
		return fmt.Errorf("unauthorized media reference")
	}
	return nil
}

func (ctrl *ProfileController) Update(c *gin.Context) {
	uid, _ := helpers.GetUserID(c)
	isAdmin := helpers.IsAdmin(c)
	var m models.TeamMember
	if err := ctrl.db.Where("user_id = ?", uid).First(&m).Error; err != nil {
		helpers.RespondError(c, http.StatusNotFound, "Member profile not found")
		return
	}
	var req structs.UpdatePortalProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	err := ctrl.db.Transaction(func(tx *gorm.DB) error {
		if req.AvatarMediaID != nil {
			if err := ctrl.verifyMediaOwner(tx, req.AvatarMediaID, uid, isAdmin, m.AvatarMediaID); err != nil {
				return err
			}
			if *req.AvatarMediaID == 0 {
				m.AvatarMediaID = nil
			} else {
				m.AvatarMediaID = req.AvatarMediaID
			}
		}
		if req.CVMediaID != nil {
			if err := ctrl.verifyMediaOwner(tx, req.CVMediaID, uid, isAdmin, m.CVMediaID); err != nil {
				return err
			}
			if *req.CVMediaID == 0 {
				m.CVMediaID = nil
			} else {
				m.CVMediaID = req.CVMediaID
			}
		}
		if req.Name != nil && *req.Name != "" && *req.Name != m.Name {
			if slug, serr := ctrl.slugService.GenerateUniqueSlug("team_members", *req.Name, &m.ID); serr == nil {
				m.Slug = slug
			}
			m.Name = helpers.StripCRLF(*req.Name)
			tx.Model(&models.User{}).Where("id = ?", uid).Update("name", m.Name)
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
			m.Skills = cleanSkillsList(*req.Skills)
		}
		if req.Location != nil {
			m.Location = helpers.StripCRLF(*req.Location)
		}
		if req.IsCVPublic != nil {
			m.IsCVPublic = *req.IsCVPublic
		}
		if err := tx.Save(&m).Error; err != nil {
			return err
		}

		if req.Experiences != nil {
			if err := tx.Where("member_id = ?", m.ID).Delete(&models.MemberExperience{}).Error; err != nil {
				return err
			}
			for i, e := range *req.Experiences {
				if err := tx.Create(&models.MemberExperience{
					MemberID:    m.ID,
					Company:     helpers.StripCRLF(e.Company),
					Position:    helpers.StripCRLF(e.Position),
					Location:    helpers.StripCRLF(e.Location),
					StartDate:   parsePortalDate(e.StartDate),
					EndDate:     parsePortalDate(e.EndDate),
					IsCurrent:   e.IsCurrent,
					Description: strings.TrimSpace(e.Description),
					SortOrder:   i,
				}).Error; err != nil {
					return err
				}
			}
		}
		if req.Educations != nil {
			if err := tx.Where("member_id = ?", m.ID).Delete(&models.MemberEducation{}).Error; err != nil {
				return err
			}
			for i, e := range *req.Educations {
				if err := tx.Create(&models.MemberEducation{
					MemberID:     m.ID,
					Institution:  helpers.StripCRLF(e.Institution),
					Degree:       helpers.StripCRLF(e.Degree),
					FieldOfStudy: helpers.StripCRLF(e.FieldOfStudy),
					StartYear:    e.StartYear,
					EndYear:      e.EndYear,
					Description:  strings.TrimSpace(e.Description),
					SortOrder:    i,
				}).Error; err != nil {
					return err
				}
			}
		}
		if req.Certificates != nil {
			var existingCerts []models.MemberCertificate
			tx.Select("media_id").Where("member_id = ?", m.ID).Find(&existingCerts)
			allowedCertMedia := map[uint64]bool{}
			for _, ec := range existingCerts {
				if ec.MediaID != nil && *ec.MediaID > 0 {
					allowedCertMedia[*ec.MediaID] = true
				}
			}
			if err := tx.Where("member_id = ?", m.ID).Delete(&models.MemberCertificate{}).Error; err != nil {
				return err
			}
			for i, ct := range *req.Certificates {
				if ct.CredentialURL != "" && !helpers.ValidateSafeURL(ct.CredentialURL, false, false) {
					return fmt.Errorf("invalid credential URL")
				}
				if ct.MediaID != nil && *ct.MediaID > 0 && !allowedCertMedia[*ct.MediaID] {
					if err := ctrl.verifyMediaOwner(tx, ct.MediaID, uid, isAdmin, nil); err != nil {
						return err
					}
				}
				if err := tx.Create(&models.MemberCertificate{
					MemberID:      m.ID,
					Title:         helpers.StripCRLF(ct.Title),
					Issuer:        helpers.StripCRLF(ct.Issuer),
					IssuedAt:      parsePortalDate(ct.IssuedAt),
					ExpiresAt:     parsePortalDate(ct.ExpiresAt),
					CredentialURL: strings.TrimSpace(ct.CredentialURL),
					MediaID:       ct.MediaID,
					SortOrder:     i,
				}).Error; err != nil {
					return err
				}
			}
		}
		if req.Links != nil {
			if err := tx.Where("member_id = ?", m.ID).Delete(&models.MemberLink{}).Error; err != nil {
				return err
			}
			for i, l := range *req.Links {
				if !helpers.ValidateSafeURL(l.URL, false, false) {
					return fmt.Errorf("invalid link URL")
				}
				if err := tx.Create(&models.MemberLink{
					MemberID:  m.ID,
					Platform:  l.Platform,
					Label:     helpers.StripCRLF(l.Label),
					URL:       strings.TrimSpace(l.URL),
					SortOrder: i,
				}).Error; err != nil {
					return err
				}
			}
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

	ctrl.auditService.LogContext(c, "portal_profile", "update", "team_member", &m.ID, "Updated own profile", nil)
	ctrl.revalidateSvc.QueueTag("team", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Profile updated successfully", m)
}

func cleanSkillsList(raw []string) models.StringList {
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

func parsePortalDate(raw *string) *time.Time {
	if raw == nil || strings.TrimSpace(*raw) == "" {
		return nil
	}
	t, err := time.Parse("2006-01-02", strings.TrimSpace(*raw))
	if err != nil {
		return nil
	}
	return &t
}
