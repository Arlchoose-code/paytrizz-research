package public

import (
	"bytes"
	"crypto"
	"crypto/rsa"
	"crypto/sha1"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"log"
	"mime"
	"mime/multipart"
	"mime/quotedprintable"
	netmail "net/mail"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

var snsCertHostRegex = regexp.MustCompile(`^sns\.[a-z0-9-]+\.amazonaws\.com$`)

const (
	MaxInboundAttachments = 15
	MaxSingleAttBytes     = 10 << 20
)

type SESHookController struct {
	db        *gorm.DB
	sesClient *services.SESClientService
	sseHub    *services.SSEHub
	httpCli   *http.Client
}

func NewSESHookController(db *gorm.DB, sesClient *services.SESClientService, sseHub *services.SSEHub) *SESHookController {
	return &SESHookController{
		db:        db,
		sesClient: sesClient,
		sseHub:    sseHub,
		httpCli:   &http.Client{Timeout: 8 * time.Second},
	}
}

type SNSMessage struct {
	Type             string `json:"Type"`
	MessageId        string `json:"MessageId"`
	TopicArn         string `json:"TopicArn"`
	Subject          string `json:"Subject"`
	Message          string `json:"Message"`
	Timestamp        string `json:"Timestamp"`
	Token            string `json:"Token"`
	SubscribeURL     string `json:"SubscribeURL"`
	SigningCertURL   string `json:"SigningCertURL"`
	Signature        string `json:"Signature"`
	SignatureVersion string `json:"SignatureVersion"`
}

func isValidSNSHost(rawURL string) bool {
	u, err := url.Parse(rawURL)
	if err != nil || strings.ToLower(u.Scheme) != "https" || u.Port() != "" {
		return false
	}
	return snsCertHostRegex.MatchString(strings.ToLower(u.Hostname()))
}

// VerifySNSSignature strictly validates AWS SNS X.509 RSA signature and SigningCertURL host.
func (ctrl *SESHookController) VerifySNSSignature(msg *SNSMessage) error {
	if !isValidSNSHost(msg.SigningCertURL) {
		return errors.New("untrusted SigningCertURL host")
	}
	if !strings.HasSuffix(msg.SigningCertURL, ".pem") {
		return errors.New("invalid certificate URL suffix")
	}

	resp, err := ctrl.httpCli.Get(msg.SigningCertURL)
	if err != nil {
		return errors.New("failed to fetch SNS signing certificate")
	}
	defer resp.Body.Close()

	certBytes, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return errors.New("failed to read SNS signing certificate")
	}
	block, _ := pem.Decode(certBytes)
	if block == nil {
		return errors.New("invalid PEM certificate")
	}
	cert, err := x509.ParseCertificate(block.Bytes)
	if err != nil {
		return errors.New("invalid X.509 certificate")
	}
	pubKey, ok := cert.PublicKey.(*rsa.PublicKey)
	if !ok {
		return errors.New("certificate public key is not RSA")
	}

	sig, err := base64.StdEncoding.DecodeString(msg.Signature)
	if err != nil {
		return errors.New("invalid base64 signature")
	}

	var canonical strings.Builder
	canonical.WriteString("Message\n" + msg.Message + "\n")
	canonical.WriteString("MessageId\n" + msg.MessageId + "\n")
	if msg.Type == "Notification" && msg.Subject != "" {
		canonical.WriteString("Subject\n" + msg.Subject + "\n")
	}
	if msg.Type == "SubscriptionConfirmation" || msg.Type == "UnsubscribeConfirmation" {
		canonical.WriteString("SubscribeURL\n" + msg.SubscribeURL + "\n")
	}
	canonical.WriteString("Timestamp\n" + msg.Timestamp + "\n")
	if msg.Type == "SubscriptionConfirmation" || msg.Type == "UnsubscribeConfirmation" {
		canonical.WriteString("Token\n" + msg.Token + "\n")
	}
	canonical.WriteString("TopicArn\n" + msg.TopicArn + "\n")
	canonical.WriteString("Type\n" + msg.Type + "\n")

	if msg.SignatureVersion == "2" {
		sum := sha256.Sum256([]byte(canonical.String()))
		return rsa.VerifyPKCS1v15(pubKey, crypto.SHA256, sum[:], sig)
	}
	sum := sha1.Sum([]byte(canonical.String()))
	return rsa.VerifyPKCS1v15(pubKey, crypto.SHA1, sum[:], sig)
}

func (ctrl *SESHookController) verifyRequest(c *gin.Context, expectedTopic string) (*SNSMessage, bool) {
	rawBody, err := io.ReadAll(io.LimitReader(c.Request.Body, 5<<20))
	if err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Failed to read request body")
		return nil, false
	}
	var msg SNSMessage
	if err := json.Unmarshal(rawBody, &msg); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid SNS JSON payload")
		return nil, false
	}
	if expectedTopic != "" && msg.TopicArn != expectedTopic {
		helpers.RespondError(c, http.StatusForbidden, "Unauthorized SNS topic")
		return nil, false
	}
	if config.AppConfig == nil || config.AppConfig.SESVerifySNSSignature {
		if err := ctrl.VerifySNSSignature(&msg); err != nil {
			log.Printf("[SESHook] Signature rejected: %v", err)
			helpers.RespondError(c, http.StatusForbidden, "Invalid SNS signature")
			return nil, false
		}
	}
	if msg.Type == "SubscriptionConfirmation" {
		if !isValidSNSHost(msg.SubscribeURL) {
			helpers.RespondError(c, http.StatusForbidden, "Untrusted SubscribeURL")
			return nil, false
		}
		resp, err := ctrl.httpCli.Get(msg.SubscribeURL)
		if err == nil {
			resp.Body.Close()
		}
		helpers.RespondSuccess(c, http.StatusOK, "SNS subscription confirmed", nil)
		return nil, false
	}
	return &msg, true
}

func (ctrl *SESHookController) Inbound(c *gin.Context) {
	expectedTopic := ""
	if config.AppConfig != nil {
		expectedTopic = config.AppConfig.SESSNSTopicInbound
	}
	snsMsg, ok := ctrl.verifyRequest(c, expectedTopic)
	if !ok {
		return
	}

	// Support unified single-topic SNS setups (e.g., paytrizz-ses-inbound-topic carrying inbound + delivery/bounce/complaint)
	var eventPeek struct {
		EventType        string `json:"eventType"`
		NotificationType string `json:"notificationType"`
	}
	if err := json.Unmarshal([]byte(snsMsg.Message), &eventPeek); err == nil {
		evKind := strings.ToLower(strings.TrimSpace(eventPeek.EventType))
		if evKind == "" {
			evKind = strings.ToLower(strings.TrimSpace(eventPeek.NotificationType))
		}
		if evKind == "delivery" || evKind == "bounce" || evKind == "complaint" {
			ctrl.processEventNotification(c, snsMsg.Message)
			return
		}
	}

	var payload struct {
		Mail struct {
			Source        string   `json:"source"`
			MessageId     string   `json:"messageId"`
			Destination   []string `json:"destination"`
			CommonHeaders struct {
				From      []string `json:"from"`
				To        []string `json:"to"`
				Cc        []string `json:"cc"`
				ReplyTo   []string `json:"replyTo"`
				Subject   string   `json:"subject"`
				MessageId string   `json:"messageId"`
			} `json:"commonHeaders"`
		} `json:"mail"`
		Receipt struct {
			Action struct {
				BucketName string `json:"bucketName"`
				ObjectKey  string `json:"objectKey"`
			} `json:"action"`
			SpamVerdict  struct{ Status string `json:"status"` } `json:"spamVerdict"`
			VirusVerdict struct{ Status string `json:"status"` } `json:"virusVerdict"`
		} `json:"receipt"`
	}
	if err := json.Unmarshal([]byte(snsMsg.Message), &payload); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid SES inbound payload")
		return
	}

	now := time.Now()
	sesMsgID := payload.Mail.MessageId
	if sesMsgID == "" {
		sesMsgID = snsMsg.MessageId
	}

	var existing models.MailInboundEvent
	if err := ctrl.db.Where("ses_message_id = ?", sesMsgID).First(&existing).Error; err == nil {
		helpers.RespondSuccess(c, http.StatusOK, "Already processed", nil)
		return
	}

	spamStatus := strings.ToUpper(payload.Receipt.SpamVerdict.Status)
	virusStatus := strings.ToUpper(payload.Receipt.VirusVerdict.Status)
	ev := models.MailInboundEvent{
		SESMessageID: sesMsgID,
		S3Bucket:     payload.Receipt.Action.BucketName,
		S3Key:        payload.Receipt.Action.ObjectKey,
		Recipients:   models.StringList(payload.Mail.Destination),
		SpamVerdict:  spamStatus,
		VirusVerdict: virusStatus,
		Status:       models.InboundStatusReceived,
		ReceivedAt:   now,
	}
	_ = ctrl.db.Create(&ev).Error

	// Quarantine virus FAIL immediately without writing attachments to disk
	if virusStatus == "FAIL" {
		ctrl.db.Model(&ev).Update("status", models.InboundStatusQuarantined)
		helpers.RespondSuccess(c, http.StatusOK, "Message quarantined (virus verdict FAIL)", nil)
		return
	}

	var rawEML []byte
	if ctrl.sesClient != nil && ev.S3Bucket != "" && ev.S3Key != "" {
		if data, err := ctrl.sesClient.DownloadS3Object(ev.S3Bucket, ev.S3Key); err == nil {
			rawEML = data
		}
	}

	var bodyText, rawHTML, inReplyTo, references, listUnsub string
	var atts []parsedAtt
	if len(rawEML) > 0 {
		bodyText, rawHTML, inReplyTo, references, listUnsub, atts = parseInboundEML(rawEML)
	}
	var cleanHTML *string
	if rawHTML != "" {
		san := helpers.SanitizeHTML(rawHTML)
		cleanHTML = &san
		if bodyText == "" {
			bodyText = helpers.HTMLToPlainText(san)
		}
	}
	if bodyText == "" {
		bodyText = "(Empty email content)"
	}

	fromAddr, fromName := payload.Mail.Source, payload.Mail.Source
	if len(payload.Mail.CommonHeaders.From) > 0 {
		if p, err := netmail.ParseAddress(payload.Mail.CommonHeaders.From[0]); err == nil {
			fromAddr = strings.ToLower(p.Address)
			if p.Name != "" {
				fromName = helpers.StripCRLF(p.Name)
			} else {
				fromName = fromAddr
			}
		}
	}
	replyToList := models.MailAddressList{}
	for _, rt := range payload.Mail.CommonHeaders.ReplyTo {
		if p, err := netmail.ParseAddress(rt); err == nil {
			replyToList = append(replyToList, models.MailAddressJSON{Name: helpers.StripCRLF(p.Name), Address: strings.ToLower(p.Address)})
		}
	}
	toList := models.MailAddressList{}
	for _, t := range payload.Mail.CommonHeaders.To {
		if p, err := netmail.ParseAddress(t); err == nil {
			toList = append(toList, models.MailAddressJSON{Name: helpers.StripCRLF(p.Name), Address: strings.ToLower(p.Address)})
		}
	}
	ccList := models.MailAddressList{}
	for _, cc := range payload.Mail.CommonHeaders.Cc {
		if p, err := netmail.ParseAddress(cc); err == nil {
			ccList = append(ccList, models.MailAddressJSON{Name: helpers.StripCRLF(p.Name), Address: strings.ToLower(p.Address)})
		}
	}
	unsubHTTP, unsubMailto := parseListUnsubscribe(listUnsub)

	subject := helpers.StripCRLF(payload.Mail.CommonHeaders.Subject)
	if subject == "" {
		subject = "(no subject)"
	}
	baseFolder := models.MailFolderInbox
	if spamStatus == "FAIL" {
		baseFolder = models.MailFolderSpam
	}
	snippet := helpers.TruncateRunes(bodyText, 180)
	rfcID := helpers.StripCRLF(payload.Mail.CommonHeaders.MessageId)
	var rfcPtr, replyPtr, refPtr *string
	if rfcID != "" {
		rfcPtr = &rfcID
	}
	if inReplyTo != "" {
		replyPtr = &inReplyTo
	}
	if references != "" {
		refPtr = &references
	}

	for _, rawDest := range payload.Mail.Destination {
		dest := strings.ToLower(strings.TrimSpace(rawDest))
		var box models.Mailbox
		if err := ctrl.db.Where("address = ? AND status = ?", dest, models.MailboxStatusActive).First(&box).Error; err != nil {
			continue
		}
		folder := baseFolder
		var sub models.MailSubscription
		subErr := ctrl.db.Where("mailbox_id = ? AND sender_address = ?", box.ID, fromAddr).First(&sub).Error
		if subErr == nil && sub.Status == "blocked" {
			folder = models.MailFolderSpam
		}
		if unsubHTTP != "" || unsubMailto != "" {
			if subErr != nil {
				_ = ctrl.db.Create(&models.MailSubscription{
					MailboxID:         box.ID,
					SenderAddress:     fromAddr,
					SenderName:        fromName,
					UnsubscribeHTTP:   unsubHTTP,
					UnsubscribeMailto: unsubMailto,
					Status:            "active",
					LastSeenAt:        now,
				}).Error
			} else {
				updates := map[string]interface{}{"last_seen_at": now, "sender_name": fromName}
				if unsubHTTP != "" {
					updates["unsubscribe_http"] = unsubHTTP
				}
				if unsubMailto != "" {
					updates["unsubscribe_mailto"] = unsubMailto
				}
				_ = ctrl.db.Model(&sub).Updates(updates).Error
			}
		} else if subErr == nil {
			_ = ctrl.db.Model(&sub).Update("last_seen_at", now).Error
		}
		msgTo := toList
		if len(msgTo) == 0 {
			msgTo = models.MailAddressList{{Address: dest}}
		}
		th := services.ResolveThreadForMessage(ctrl.db, box.ID, subject, replyPtr, refPtr)
		var thID *uint64
		if th != nil {
			thID = &th.ID
		}
		msg := models.MailMessage{
			MailboxID:      box.ID,
			ThreadID:       thID,
			Direction:      models.MailDirectionInbound,
			Folder:         folder,
			State:          models.MailStateReceived,
			RFCMessageID:   rfcPtr,
			InReplyTo:      replyPtr,
			ReferencesHDR:  refPtr,
			SESMessageID:   &sesMsgID,
			FromAddress:    fromAddr,
			FromName:       fromName,
			ReplyToJSON:    replyToList,
			ToJSON:         msgTo,
			CcJSON:         ccList,
			Subject:        subject,
			Snippet:        snippet,
			BodyText:       bodyText,
			BodyHTML:       cleanHTML,
			HasAttachments: len(atts) > 0,
			IsRead:         false,
			DeliveryStatus: models.MailDeliveryDelivered,
			SortAt:         now,
			ReceivedAt:     &now,
		}
		if err := ctrl.db.Create(&msg).Error; err == nil {
			if len(atts) > 0 {
				ctrl.saveInboundAttachments(box.ID, msg.ID, atts)
			}
			if folder == models.MailFolderInbox {
				services.MaybeQueueAutoReply(ctrl.db, &box, fromAddr, subject, rfcID, listUnsub, "")
			}
			if ctrl.sseHub != nil {
				p := map[string]interface{}{"mailbox_id": box.ID, "message_id": msg.ID, "subject": msg.Subject}
				if box.OwnerType == models.MailboxOwnerCompany || box.UserID == nil {
					ctrl.sseHub.BroadcastAdmins("new_message", p)
				} else {
					ctrl.sseHub.BroadcastUser(*box.UserID, "new_message", p)
				}
			}
		}
	}

	ctrl.db.Model(&ev).Update("status", models.InboundStatusProcessed)
	helpers.RespondSuccess(c, http.StatusOK, "Inbound email processed", nil)
}

func (ctrl *SESHookController) Events(c *gin.Context) {
	expectedTopic := ""
	if config.AppConfig != nil {
		expectedTopic = config.AppConfig.SESSNSTopicEvents
	}
	snsMsg, ok := ctrl.verifyRequest(c, expectedTopic)
	if !ok {
		return
	}
	ctrl.processEventNotification(c, snsMsg.Message)
}

func (ctrl *SESHookController) processEventNotification(c *gin.Context, rawMsg string) {
	var ev struct {
		EventType        string `json:"eventType"`
		NotificationType string `json:"notificationType"`
		Mail             struct {
			MessageId string `json:"messageId"`
		} `json:"mail"`
		Bounce struct {
			BounceType        string `json:"bounceType"`
			BouncedRecipients []struct {
				EmailAddress string `json:"emailAddress"`
			} `json:"bouncedRecipients"`
		} `json:"bounce"`
		Complaint struct {
			ComplainedRecipients []struct {
				EmailAddress string `json:"emailAddress"`
			} `json:"complainedRecipients"`
		} `json:"complaint"`
	}
	if err := json.Unmarshal([]byte(rawMsg), &ev); err != nil {
		helpers.RespondError(c, http.StatusBadRequest, "Invalid SES event payload")
		return
	}

	evType := ev.EventType
	if evType == "" {
		evType = ev.NotificationType
	}
	switch strings.ToLower(evType) {
	case "delivery":
		ctrl.db.Model(&models.MailMessage{}).Where("ses_message_id = ?", ev.Mail.MessageId).Update("delivery_status", models.MailDeliveryDelivered)
		ctrl.db.Model(&models.InquiryReply{}).Where("ses_message_id = ?", ev.Mail.MessageId).Update("delivery_status", models.MailDeliveryDelivered)
	case "bounce":
		ctrl.db.Model(&models.MailMessage{}).Where("ses_message_id = ?", ev.Mail.MessageId).Update("delivery_status", models.MailDeliveryBounced)
		ctrl.db.Model(&models.InquiryReply{}).Where("ses_message_id = ?", ev.Mail.MessageId).Update("delivery_status", models.MailDeliveryBounced)
		if strings.EqualFold(ev.Bounce.BounceType, "Permanent") {
			for _, r := range ev.Bounce.BouncedRecipients {
				addr := strings.ToLower(strings.TrimSpace(r.EmailAddress))
				ctrl.db.Model(&models.NewsletterSubscriber{}).Where("email = ?", addr).Update("status", "bounced")
			}
		}
	case "complaint":
		ctrl.db.Model(&models.MailMessage{}).Where("ses_message_id = ?", ev.Mail.MessageId).Update("delivery_status", models.MailDeliveryComplained)
		ctrl.db.Model(&models.InquiryReply{}).Where("ses_message_id = ?", ev.Mail.MessageId).Update("delivery_status", models.MailDeliveryComplained)
		for _, r := range ev.Complaint.ComplainedRecipients {
			addr := strings.ToLower(strings.TrimSpace(r.EmailAddress))
			ctrl.db.Model(&models.NewsletterSubscriber{}).Where("email = ?", addr).Update("status", "complained")
		}
	}

	helpers.RespondSuccess(c, http.StatusOK, "SES event recorded", nil)
}

func (ctrl *SESHookController) saveInboundAttachments(mailboxID, msgID uint64, atts []parsedAtt) {
	dir := "./storage/private/mail/attachments"
	if config.AppConfig != nil && config.AppConfig.PrivateStoragePath != "" {
		dir = filepath.Join(config.AppConfig.PrivateStoragePath, "mail", "attachments")
	}
	_ = os.MkdirAll(dir, 0700)
	for _, a := range atts {
		if len(a.Data) == 0 || len(a.Data) > MaxSingleAttBytes {
			continue
		}
		tok, err := helpers.GenerateURLSafeToken(20)
		if err != nil {
			continue
		}
		cleanName := helpers.StripCRLF(filepath.Base(a.Filename))
		storedName := tok + filepath.Ext(cleanName)
		dest := filepath.Join(dir, storedName)
		if err := os.WriteFile(dest, a.Data, 0600); err != nil {
			continue
		}
		sum := sha256.Sum256(a.Data)
		_ = ctrl.db.Create(&models.MailAttachment{
			MailboxID:    &mailboxID,
			MessageID:    &msgID,
			OriginalName: cleanName,
			StoredName:   storedName,
			Mime:         a.Mime,
			SizeBytes:    int64(len(a.Data)),
			SHA256:       fmt.Sprintf("%x", sum),
		}).Error
	}
}

type parsedAtt struct {
	Filename string
	Mime     string
	Data     []byte
}

func parseInboundEML(raw []byte) (string, string, string, string, string, []parsedAtt) {
	msg, err := netmail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		return string(raw), "", "", "", "", nil
	}
	inReplyTo := helpers.StripCRLF(msg.Header.Get("In-Reply-To"))
	refs := helpers.StripCRLF(msg.Header.Get("References"))
	listUnsub := helpers.StripCRLF(msg.Header.Get("List-Unsubscribe"))
	text, htmlBody, atts := parsePart(msg.Header, msg.Body, 0)
	if len(atts) > MaxInboundAttachments {
		atts = atts[:MaxInboundAttachments]
	}
	return text, htmlBody, inReplyTo, refs, listUnsub, atts
}

func parseListUnsubscribe(raw string) (httpURL, mailtoURL string) {
	if strings.TrimSpace(raw) == "" {
		return "", ""
	}
	for _, part := range strings.Split(raw, ",") {
		val := strings.TrimSpace(strings.Trim(strings.TrimSpace(part), "<>"))
		if val == "" {
			continue
		}
		lower := strings.ToLower(val)
		if (strings.HasPrefix(lower, "https://") || strings.HasPrefix(lower, "http://")) && httpURL == "" {
			if helpers.ValidateSafeURL(val, false, false) {
				httpURL = helpers.TruncateRunes(val, 490)
			}
		} else if strings.HasPrefix(lower, "mailto:") && mailtoURL == "" {
			if helpers.ValidateSafeURL(val, false, true) {
				mailtoURL = helpers.TruncateRunes(val, 250)
			}
		}
	}
	return httpURL, mailtoURL
}

func parsePart(header netmail.Header, body io.Reader, depth int) (string, string, []parsedAtt) {
	if depth > 6 {
		return "", "", nil
	}
	ct := header.Get("Content-Type")
	if ct == "" {
		ct = "text/plain"
	}
	mt, params, err := mime.ParseMediaType(ct)
	if err != nil {
		mt = "text/plain"
	}
	disp, dispParams, _ := mime.ParseMediaType(header.Get("Content-Disposition"))
	fname := dispParams["filename"]
	if fname == "" {
		fname = params["name"]
	}

	readDecoded := func() []byte {
		var r io.Reader = body
		switch strings.ToLower(strings.TrimSpace(header.Get("Content-Transfer-Encoding"))) {
		case "quoted-printable":
			r = quotedprintable.NewReader(body)
		case "base64":
			r = base64.NewDecoder(base64.StdEncoding, body)
		}
		b, _ := io.ReadAll(io.LimitReader(r, MaxSingleAttBytes+1))
		return b
	}

	if disp == "attachment" || fname != "" {
		data := readDecoded()
		if len(data) > 0 && len(data) <= MaxSingleAttBytes {
			if fname == "" {
				fname = "attachment"
			}
			return "", "", []parsedAtt{{Filename: fname, Mime: mt, Data: data}}
		}
		return "", "", nil
	}
	if strings.HasPrefix(mt, "multipart/") && params["boundary"] != "" {
		mr := multipart.NewReader(body, params["boundary"])
		var txt, htmlOut string
		var atts []parsedAtt
		for {
			part, err := mr.NextPart()
			if err != nil {
				break
			}
			t, h, a := parsePart(netmail.Header(part.Header), part, depth+1)
			if t != "" && txt == "" {
				txt = t
			}
			if h != "" && htmlOut == "" {
				htmlOut = h
			}
			atts = append(atts, a...)
		}
		return txt, htmlOut, atts
	}
	data := readDecoded()
	if strings.HasPrefix(mt, "text/html") {
		return "", string(data), nil
	}
	if strings.HasPrefix(mt, "text/plain") {
		return string(data), "", nil
	}
	return "", "", nil
}
