package services

import (
	"errors"
	"fmt"
	"html"
	"log"
	"regexp"
	"strconv"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"gorm.io/gorm"
)

var (
	placeholderRegex       = regexp.MustCompile(`\{\{([a-zA-Z0-9_]+)\}\}`)
	initialPasswordHTMLRe  = regexp.MustCompile(`(?is)(<strong>\s*Initial Password:\s*</strong>\s*)(?:[^<\r\n]+)`)
	initialPasswordTextRe  = regexp.MustCompile(`(?i)(Initial Password:\s*)(?:[^\r\n]+)`)
)

type EmailOutboxService struct {
	db *gorm.DB
}

func NewEmailOutboxService(db *gorm.DB) *EmailOutboxService {
	return &EmailOutboxService{db: db}
}

func (s *EmailOutboxService) Enqueue(
	templateKey *string,
	toEmail string,
	toName *string,
	subject string,
	bodyHTML string,
	bodyText string,
	replyTo *string,
	relatedType *string,
	relatedID *uint64,
) (*models.EmailOutbox, error) {
	cleanReplyTo := replyTo
	if cleanReplyTo != nil {
		v := strings.ToLower(helpers.StripCRLF(*cleanReplyTo))
		if v == "" {
			cleanReplyTo = nil
		} else {
			cleanReplyTo = &v
		}
	}
	entry := &models.EmailOutbox{
		TemplateKey:   templateKey,
		ToEmail:       strings.ToLower(helpers.StripCRLF(toEmail)),
		ToName:        toName,
		ReplyTo:       cleanReplyTo,
		Subject:       helpers.StripCRLF(subject),
		BodyHTML:      bodyHTML,
		BodyText:      bodyText,
		RelatedType:   relatedType,
		RelatedID:     relatedID,
		Status:        "pending",
		Attempts:      0,
		MaxAttempts:   5,
		NextAttemptAt: time.Now(),
	}
	if err := s.db.Create(entry).Error; err != nil {
		return nil, err
	}
	return entry, nil
}

func (s *EmailOutboxService) SendTemplated(
	templateKey string,
	toEmail string,
	toName *string,
	vars map[string]string,
	replyTo *string,
	relatedType *string,
	relatedID *uint64,
) (*models.EmailOutbox, error) {
	var tmpl models.EmailTemplate
	if err := s.db.Where("`key` = ? AND is_active = ?", templateKey, true).First(&tmpl).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("email template '%s' not found or inactive", templateKey)
		}
		return nil, err
	}
	subj, bodyHTML, bodyText := InterpolateTemplate(tmpl.Subject, tmpl.BodyHTML, tmpl.BodyText, vars)
	return s.Enqueue(&templateKey, toEmail, toName, subj, bodyHTML, bodyText, replyTo, relatedType, relatedID)
}

// InterpolateTemplate performs SINGLE-PASS substitution with HTML escaping on BodyHTML and CRLF stripping on Subject.
func InterpolateTemplate(rawSubject, rawBodyHTML, rawBodyText string, vars map[string]string) (string, string, string) {
	frontendURL := "http://localhost:3000"
	appName := "PayTrizz Research"
	if config.AppConfig != nil {
		if config.AppConfig.FrontendURL != "" {
			frontendURL = strings.TrimRight(config.AppConfig.FrontendURL, "/")
		}
		if config.AppConfig.AppName != "" {
			appName = config.AppConfig.AppName
		}
	}

	merged := map[string]string{
		"frontend_url": frontendURL,
		"login_url":    frontendURL + "/login",
		"reset_url":    frontendURL + "/reset-password",
		"admin_url":    frontendURL + "/admin",
		"app_name":     appName,
		"year":         strconv.Itoa(time.Now().Year()),
	}
	for k, v := range vars {
		merged[k] = v
	}

	replaceOne := func(src string, escapeHTML bool) string {
		return placeholderRegex.ReplaceAllStringFunc(src, func(match string) string {
			key := match[2 : len(match)-2]
			val, ok := merged[key]
			if !ok {
				return ""
			}
			if escapeHTML {
				return html.EscapeString(val)
			}
			return val
		})
	}

	subject := helpers.StripCRLF(replaceOne(rawSubject, false))
	bodyHTML := replaceOne(rawBodyHTML, true)
	bodyText := replaceOne(rawBodyText, false)
	return subject, bodyHTML, bodyText
}

// RedactSensitiveContent completely replaces temporary plaintext passwords with [REDACTED] after delivery.
func RedactSensitiveContent(bodyHTML, bodyText string) (string, string) {
	redactedHTML := initialPasswordHTMLRe.ReplaceAllString(bodyHTML, "${1}[REDACTED]")
	redactedText := initialPasswordTextRe.ReplaceAllString(bodyText, "${1}[REDACTED]")
	return redactedHTML, redactedText
}

func (s *EmailOutboxService) RedactOutboxPassword(outboxID uint64) error {
	var outbox models.EmailOutbox
	if err := s.db.First(&outbox, outboxID).Error; err != nil {
		return err
	}
	if outbox.Status != "sent" {
		return nil
	}
	newHTML, newText := RedactSensitiveContent(outbox.BodyHTML, outbox.BodyText)
	if newHTML != outbox.BodyHTML || newText != outbox.BodyText {
		if err := s.db.Model(&outbox).Updates(map[string]interface{}{
			"body_html": newHTML,
			"body_text": newText,
		}).Error; err != nil {
			log.Printf("[EmailOutboxService] Failed to redact credentials for outbox ID %d: %v", outboxID, err)
			return err
		}
	}
	return nil
}
