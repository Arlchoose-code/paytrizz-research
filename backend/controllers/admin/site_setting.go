package admin

import (
	"encoding/json"
	"net/http"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/structs"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// Explicit allowlist of editable settings prevents unknown/secret keys from leaking as public.
var knownSettingKeys = map[string]struct {
	Group    string
	Type     string
	IsPublic bool
}{
	"site_name":                     {"general", "string", true},
	"site_tagline":                  {"general", "string", true},
	"site_description":              {"general", "string", true},
	"site_url":                      {"general", "string", true},
	"title_separator":               {"general", "string", true},
	"meta_keywords":                 {"general", "string", true},
	"footer_copyright":              {"general", "string", true},
	"logo_url":                      {"general", "string", true},
	"logo_dark_url":                 {"general", "string", true},
	"favicon_url":                   {"general", "string", true},
	"contact_email":                 {"general", "string", true},
	"contact_phone":                 {"general", "string", true},
	"contact_address":               {"general", "string", true},
	"feature_turnstile":             {"features", "boolean", true},
	"maintenance_mode":              {"features", "boolean", true},
	"notify_admin_on_inquiry":       {"notifications", "boolean", false},
	"inquiry_notification_email":    {"notifications", "string", false},
	"og_default_image":              {"seo", "string", true},
	"robots_allow_ai_crawler":       {"seo", "boolean", true},
	"robots_index_models":           {"seo", "boolean", true},
	"robots_index_work":             {"seo", "boolean", true},
	"robots_index_research":         {"seo", "boolean", true},
	"robots_index_newsroom":         {"seo", "boolean", true},
	"robots_index_team":             {"seo", "boolean", true},
	"mail_max_mailboxes_per_member": {"mail", "number", false},
	"mail_deleted_retention_days":   {"mail", "number", false},
}

type SiteSettingController struct {
	db            *gorm.DB
	revalidateSvc *services.RevalidateService
	auditService  *services.AuditService
}

func NewSiteSettingController(db *gorm.DB, revSvc *services.RevalidateService, auditSvc *services.AuditService) *SiteSettingController {
	return &SiteSettingController{db: db, revalidateSvc: revSvc, auditService: auditSvc}
}

func (ctrl *SiteSettingController) Index(c *gin.Context) {
	var rows []models.SiteSetting
	ctrl.db.Order("`group` ASC, `key` ASC").Find(&rows)
	out := make(map[string]string, len(rows))
	for _, r := range rows {
		out[r.Key] = helpers.CleanJSONString(r.Value)
	}
	helpers.RespondSuccess(c, http.StatusOK, "Get settings success", gin.H{
		"values": out,
		"items":  rows,
	})
}

func (ctrl *SiteSettingController) BulkUpdate(c *gin.Context) {
	var req structs.BulkUpdateSiteSettingsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}

	err := ctrl.db.Transaction(func(tx *gorm.DB) error {
		for k, val := range req.Settings {
			meta, allowed := knownSettingKeys[k]
			if !allowed {
				continue // Ignore unknown keys rather than creating IsPublic:true rows!
			}
			encoded, err := json.Marshal(val)
			if err != nil {
				return err
			}
			var existing models.SiteSetting
			if err := tx.Where("`key` = ?", k).First(&existing).Error; err != nil {
				rec := models.SiteSetting{
					Group:    meta.Group,
					Key:      k,
					Value:    string(encoded),
					Type:     meta.Type,
					IsPublic: meta.IsPublic,
				}
				if err := tx.Create(&rec).Error; err != nil {
					return err
				}
			} else {
				if err := tx.Model(&existing).Updates(map[string]interface{}{
					"value":     string(encoded),
					"is_public": meta.IsPublic,
				}).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		helpers.RespondError(c, http.StatusInternalServerError, "Failed to update settings")
		return
	}

	ctrl.auditService.LogContext(c, "settings", "bulk_update", "site_setting", nil, "Updated site settings", nil)
	ctrl.revalidateSvc.QueueTag("settings", nil)
	ctrl.revalidateSvc.QueueTag("seo", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Settings saved successfully", nil)
}

func (ctrl *SiteSettingController) Update(c *gin.Context) {
	key := c.Param("key")
	meta, allowed := knownSettingKeys[key]
	if !allowed {
		helpers.RespondError(c, http.StatusBadRequest, "Unknown setting key")
		return
	}
	var req structs.UpdateSiteSettingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	encoded, _ := json.Marshal(req.Value)
	var existing models.SiteSetting
	if err := ctrl.db.Where("`key` = ?", key).First(&existing).Error; err != nil {
		existing = models.SiteSetting{Group: meta.Group, Key: key, Value: string(encoded), Type: meta.Type, IsPublic: meta.IsPublic}
		ctrl.db.Create(&existing)
	} else {
		ctrl.db.Model(&existing).Updates(map[string]interface{}{"value": string(encoded), "is_public": meta.IsPublic})
	}
	if key == "site_tagline" && req.Value != "" {
		ctrl.db.Model(&models.SEOSetting{}).Where("page_key = ?", "home").Update("title", helpers.StripCRLF(req.Value))
	}
	if key == "site_description" && req.Value != "" {
		ctrl.db.Model(&models.SEOSetting{}).Where("page_key = ?", "home").Update("description", helpers.StripCRLF(req.Value))
	}
	ctrl.revalidateSvc.QueueTag("settings", nil)
	ctrl.revalidateSvc.QueueTag("seo", nil)
	ctrl.revalidateSvc.QueueTag("sitemap", nil)
	helpers.RespondSuccess(c, http.StatusOK, "Setting updated", existing)
}
