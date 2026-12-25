package admin

import (
	"context"
	"net"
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

type MailSettingController struct {
	db             *gorm.DB
	mailboxService *services.MailboxService
	sesClient      *services.SESClientService
	auditService   *services.AuditService
}

func NewMailSettingController(db *gorm.DB, mailboxSvc *services.MailboxService, sesClient *services.SESClientService, auditSvc *services.AuditService) *MailSettingController {
	return &MailSettingController{db: db, mailboxService: mailboxSvc, sesClient: sesClient, auditService: auditSvc}
}

func (ctrl *MailSettingController) Index(c *gin.Context) {
	var reserved []models.ReservedMailName
	ctrl.db.Order("local_part ASC").Find(&reserved)

	var mailSettings []models.SiteSetting
	ctrl.db.Where("`group` = ?", "mail").Find(&mailSettings)
	vals := map[string]string{}
	for _, s := range mailSettings {
		vals[s.Key] = helpers.CleanJSONString(s.Value)
	}

	var allBoxes []models.Mailbox
	ctrl.db.Preload("User").Order("owner_type ASC, status ASC, id ASC").Find(&allBoxes)
	type boxSummary struct {
		ID          uint64 `json:"id"`
		Address     string `json:"address"`
		DisplayName string `json:"display_name"`
		OwnerType   string `json:"owner_type"`
		OwnerName   string `json:"owner_name"`
		Status      string `json:"status"`
		IsDefault   bool   `json:"is_default"`
	}
	boxList := make([]boxSummary, len(allBoxes))
	for i, b := range allBoxes {
		ownerName := "Company"
		if b.User != nil && b.User.Name != "" {
			ownerName = b.User.Name
		}
		boxList[i] = boxSummary{
			ID: b.ID, Address: b.Address, DisplayName: b.DisplayName,
			OwnerType: b.OwnerType, OwnerName: ownerName,
			Status: b.Status, IsDefault: b.IsDefault,
		}
	}

	domain := "paytrizz.com"
	region := "ap-southeast-1"
	if config.AppConfig != nil {
		domain = config.AppConfig.MailDomain
		region = config.AppConfig.AWSRegion
	}
	sesConfigured := config.AppConfig != nil && config.AppConfig.AWSAccessKeyID != "" && config.AppConfig.AWSSecretAccessKey != ""

	helpers.RespondSuccess(c, http.StatusOK, "Get mail settings success", gin.H{
		"mail_domain":    domain,
		"aws_region":     region,
		"ses_configured": sesConfigured,
		"settings":       vals,
		"reserved_names": reserved,
		"mailboxes":      boxList,
	})
}

func (ctrl *MailSettingController) StoreReserved(c *gin.Context) {
	var req structs.CreateReservedMailNameRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.RespondValidationError(c, err)
		return
	}
	clean, err := ctrl.mailboxService.ValidateLocalPart(req.LocalPart)
	if err != nil {
		// Allow 2-char reserved aliases like "hr"
		clean = strings.ToLower(strings.TrimSpace(req.LocalPart))
		if len(clean) < 2 || len(clean) > 32 {
			helpers.RespondError(c, http.StatusBadRequest, err.Error())
			return
		}
	}
	actorID, _ := helpers.GetUserID(c)
	rec := models.ReservedMailName{LocalPart: clean, Reason: helpers.StripCRLF(req.Reason), CreatedBy: &actorID}
	if err := ctrl.db.Create(&rec).Error; err != nil {
		helpers.RespondError(c, http.StatusConflict, "This reserved name already exists")
		return
	}
	ctrl.auditService.LogContext(c, "mail_settings", "add_reserved", "reserved_mail_name", &rec.ID, "Reserved @"+clean, nil)
	helpers.RespondSuccess(c, http.StatusCreated, "Reserved name added", rec)
}

func (ctrl *MailSettingController) DestroyReserved(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid ID")
		return
	}
	ctrl.db.Delete(&models.ReservedMailName{}, id)
	helpers.RespondSuccess(c, http.StatusOK, "Reserved name removed", nil)
}

func (ctrl *MailSettingController) DNSCheck(c *gin.Context) {
	domain := "paytrizz.com"
	region := "ap-southeast-1"
	if config.AppConfig != nil {
		if config.AppConfig.MailDomain != "" {
			domain = config.AppConfig.MailDomain
		}
		if config.AppConfig.AWSRegion != "" {
			region = config.AppConfig.AWSRegion
		}
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 8*time.Second)
	defer cancel()
	r := net.DefaultResolver

	// Optional live AWS SESv2 identity & Easy DKIM status when AWS credentials are configured
	var idStatus *services.SESIdentityStatus
	if ctrl.sesClient != nil && ctrl.sesClient.IsConfigured() {
		if st, err := ctrl.sesClient.GetEmailIdentityStatus(ctx, domain); err == nil {
			idStatus = st
		}
	}

	type dnsItem struct {
		Type    string   `json:"type"`
		Host    string   `json:"host"`
		Status  string   `json:"status"` // ok | warning | missing
		Values  []string `json:"values"`
		Message string   `json:"message"`
	}
	results := []dnsItem{}

	// 1. MX
	mxVals := []string{}
	mxOK := false
	if mxs, err := r.LookupMX(ctx, domain); err == nil && len(mxs) > 0 {
		for _, m := range mxs {
			h := strings.TrimSuffix(m.Host, ".")
			mxVals = append(mxVals, strconv.Itoa(int(m.Pref))+" "+h)
			if strings.Contains(strings.ToLower(h), "amazonaws.com") {
				mxOK = true
			}
		}
	}
	mxItem := dnsItem{Type: "MX", Host: domain, Values: mxVals}
	if mxOK {
		mxItem.Status = "ok"
		mxItem.Message = "Points to AWS SES inbound endpoint."
	} else if len(mxVals) > 0 {
		mxItem.Status = "warning"
		mxItem.Message = "MX records found, verify inbound routing to inbound-smtp." + region + ".amazonaws.com."
	} else {
		mxItem.Status = "missing"
		mxItem.Message = "No MX record found. Add MX inbound-smtp." + region + ".amazonaws.com (priority 10)."
	}
	results = append(results, mxItem)

	// 2. SPF (check apex domain first, then AWS SES Custom MAIL FROM subdomain mail.<domain>)
	spfHost := domain
	spfVals := []string{}
	fromMailSubdomain := false
	if txts, err := r.LookupTXT(ctx, domain); err == nil {
		for _, t := range txts {
			if strings.Contains(strings.ToLower(t), "v=spf1") {
				spfVals = append(spfVals, t)
			}
		}
	}
	if len(spfVals) == 0 {
		mailSub := "mail." + domain
		if idStatus != nil && idStatus.MailFromDomain != "" {
			mailSub = idStatus.MailFromDomain
		}
		if txts, err := r.LookupTXT(ctx, mailSub); err == nil {
			for _, t := range txts {
				if strings.Contains(strings.ToLower(t), "v=spf1") {
					spfVals = append(spfVals, t)
				}
			}
		}
		if len(spfVals) > 0 {
			spfHost = mailSub
			fromMailSubdomain = true
		}
	}
	spfItem := dnsItem{Type: "SPF", Host: spfHost, Values: spfVals}
	if len(spfVals) > 0 {
		hasSES := false
		for _, v := range spfVals {
			if strings.Contains(strings.ToLower(v), "amazonses.com") {
				hasSES = true
			}
		}
		if hasSES {
			spfItem.Status = "ok"
			if fromMailSubdomain {
				spfItem.Message = "Custom MAIL FROM SPF record includes amazonses.com."
			} else {
				spfItem.Message = "SPF record includes amazonses.com."
			}
		} else {
			spfItem.Status = "warning"
			spfItem.Message = "SPF record exists, consider adding include:amazonses.com."
		}
	} else {
		spfItem.Status = "missing"
		spfItem.Message = "No SPF record found on apex or mail." + domain + ". Recommended: v=spf1 include:amazonses.com ~all"
	}
	results = append(results, spfItem)

	// 3. DMARC
	dmarcHost := "_dmarc." + domain
	dmarcVals := []string{}
	if txts, err := r.LookupTXT(ctx, dmarcHost); err == nil {
		for _, t := range txts {
			if strings.Contains(strings.ToLower(t), "v=dmarc1") {
				dmarcVals = append(dmarcVals, t)
			}
		}
	}
	dmarcItem := dnsItem{Type: "DMARC", Host: dmarcHost, Values: dmarcVals}
	if len(dmarcVals) > 0 {
		dmarcItem.Status = "ok"
		dmarcItem.Message = "DMARC policy record found."
	} else {
		dmarcItem.Status = "missing"
		dmarcItem.Message = "No DMARC record found. Recommended: v=DMARC1; p=quarantine; rua=mailto:dmarc@" + domain
	}
	results = append(results, dmarcItem)

	// 4. AWS SES domain verification (live SESv2 API when configured, TXT fallback otherwise)
	if idStatus != nil {
		sesItem := dnsItem{
			Type:   "SES_VERIFY",
			Host:   domain,
			Values: []string{"AWS SES Identity: " + idStatus.VerificationStatus},
		}
		if idStatus.VerifiedForSending || strings.EqualFold(idStatus.VerificationStatus, "SUCCESS") {
			sesItem.Status = "ok"
			sesItem.Message = "Domain identity is verified for sending in AWS SES (" + region + ")."
		} else {
			sesItem.Status = "warning"
			if strings.EqualFold(idStatus.VerificationStatus, "FAILED") || strings.EqualFold(idStatus.VerificationStatus, "NOT_STARTED") {
				sesItem.Status = "missing"
			}
			sesItem.Message = "AWS SES domain identity status: " + idStatus.VerificationStatus + "."
		}
		results = append(results, sesItem)
	} else {
		sesHost := "_amazonses." + domain
		sesVals := []string{}
		if txts, err := r.LookupTXT(ctx, sesHost); err == nil {
			sesVals = append(sesVals, txts...)
		}
		sesItem := dnsItem{Type: "SES_VERIFY", Host: sesHost, Values: sesVals}
		if len(sesVals) > 0 {
			sesItem.Status = "ok"
			sesItem.Message = "AWS SES domain verification TXT record found."
		} else {
			sesItem.Status = "warning"
			sesItem.Message = "Not found (optional if verified via Easy DKIM CNAME selectors)."
		}
		results = append(results, sesItem)
	}

	// 5. DKIM (live Easy DKIM status from AWS SESv2 when configured)
	if idStatus != nil {
		dkimVals := make([]string, 0, len(idStatus.DkimTokens))
		for _, tok := range idStatus.DkimTokens {
			dkimVals = append(dkimVals, tok+"._domainkey."+domain)
		}
		dkimItem := dnsItem{
			Type:   "DKIM",
			Host:   "*._domainkey." + domain,
			Values: dkimVals,
		}
		if strings.EqualFold(idStatus.DkimStatus, "SUCCESS") && idStatus.DkimEnabled {
			dkimItem.Status = "ok"
			if idStatus.DkimKeyLength != "" {
				dkimItem.Message = "Easy DKIM is active and verified in AWS SES (" + idStatus.DkimKeyLength + ")."
			} else {
				dkimItem.Message = "Easy DKIM is active and verified in AWS SES."
			}
		} else {
			dkimItem.Status = "warning"
			msg := "Easy DKIM status in AWS SES: " + idStatus.DkimStatus
			if !idStatus.DkimEnabled {
				msg += " (signing disabled)"
			}
			dkimItem.Message = msg + "."
		}
		results = append(results, dkimItem)

		// 6. Custom MAIL FROM status from AWS SESv2 (when configured on the identity)
		if idStatus.MailFromDomain != "" {
			mfStatus := "warning"
			if strings.EqualFold(idStatus.MailFromStatus, "SUCCESS") {
				mfStatus = "ok"
			}
			results = append(results, dnsItem{
				Type:    "MAIL_FROM",
				Host:    idStatus.MailFromDomain,
				Status:  mfStatus,
				Values:  []string{"Status: " + idStatus.MailFromStatus},
				Message: "Custom MAIL FROM domain configured in AWS SES (" + region + ").",
			})
		}
	} else {
		results = append(results, dnsItem{
			Type:    "DKIM",
			Host:    "*._domainkey." + domain,
			Status:  "warning",
			Values:  []string{},
			Message: "Configure AWS SES credentials to inspect Easy DKIM live, or verify the 3 Easy DKIM CNAME records in AWS SES Console (" + region + ").",
		})
	}

	helpers.RespondSuccess(c, http.StatusOK, "DNS health check complete", gin.H{
		"domain":     domain,
		"aws_region": region,
		"checked_at": time.Now().Format(time.RFC3339),
		"records":    results,
	})
}
