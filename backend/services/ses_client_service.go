package services

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"log"
	"mime"
	"mime/multipart"
	"net/mail"
	"net/textproto"
	"path/filepath"
	"strings"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/helpers"

	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/sesv2"
	"github.com/aws/aws-sdk-go-v2/service/sesv2/types"
)

const (
	MaxS3ObjectBytes = 25 << 20 // 25 MB cap
	SESCallTimeout   = 20 * time.Second
)

type SESAttachment struct {
	Filename string
	Mime     string
	Data     []byte
}

type SESRawEmailOptions struct {
	From          string
	To            []string
	Cc            []string
	Bcc           []string
	ReplyTo       []string
	Subject       string
	BodyText      string
	BodyHTML      *string
	InReplyTo     string
	ReferencesHDR string
	MessageID     string
	Attachments   []SESAttachment
}

type SESClientService struct {
	sesClient   *sesv2.Client
	s3Client    *s3.Client
	configured  bool
	inboundBkt  string
	inboundPref string
}

func NewSESClientService() *SESClientService {
	cfg := config.AppConfig
	if cfg == nil || cfg.AWSAccessKeyID == "" || cfg.AWSSecretAccessKey == "" {
		log.Println("[SESClient] AWS credentials not configured; email dispatch will run in local simulation mode (development only)")
		return &SESClientService{configured: false}
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	awsCfg, err := awsconfig.LoadDefaultConfig(ctx,
		awsconfig.WithRegion(cfg.AWSRegion),
		awsconfig.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(cfg.AWSAccessKeyID, cfg.AWSSecretAccessKey, "")),
	)
	if err != nil {
		log.Printf("[SESClient] Failed to initialize AWS SDK config: %v", err)
		return &SESClientService{configured: false}
	}

	return &SESClientService{
		sesClient:   sesv2.NewFromConfig(awsCfg),
		s3Client:    s3.NewFromConfig(awsCfg),
		configured:  true,
		inboundBkt:  cfg.SESInboundBucket,
		inboundPref: cfg.SESInboundPrefix,
	}
}

func (s *SESClientService) IsConfigured() bool {
	return s != nil && s.configured && s.sesClient != nil
}

func sanitizeAddressList(addrs []string) []string {
	var clean []string
	for _, a := range addrs {
		v := helpers.StripCRLF(a)
		if v == "" {
			continue
		}
		if parsed, err := mail.ParseAddress(v); err == nil {
			clean = append(clean, parsed.String())
		}
	}
	return clean
}

// SendRawMessage builds and dispatches a CR/LF-safe RFC 5322 MIME email via AWS SESv2.
func (s *SESClientService) SendRawMessage(opts SESRawEmailOptions) (string, error) {
	if !s.IsConfigured() {
		if config.AppConfig != nil && config.AppConfig.IsProduction() {
			return "", errors.New("AWS SES is not configured in production")
		}
		return fmt.Sprintf("SIM-%d", time.Now().UnixNano()), nil
	}

	raw, err := BuildRawMIME(opts)
	if err != nil {
		return "", err
	}

	var allDest []string
	allDest = append(allDest, sanitizeAddressList(opts.To)...)
	allDest = append(allDest, sanitizeAddressList(opts.Cc)...)
	allDest = append(allDest, sanitizeAddressList(opts.Bcc)...)
	if len(allDest) == 0 {
		return "", errors.New("at least one valid recipient is required")
	}

	ctx, cancel := context.WithTimeout(context.Background(), SESCallTimeout)
	defer cancel()

	input := &sesv2.SendEmailInput{
		FromEmailAddress: &opts.From,
		Destination: &types.Destination{
			ToAddresses:  sanitizeAddressList(opts.To),
			CcAddresses:  sanitizeAddressList(opts.Cc),
			BccAddresses: sanitizeAddressList(opts.Bcc),
		},
		Content: &types.EmailContent{
			Raw: &types.RawMessage{Data: raw},
		},
	}
	if config.AppConfig != nil && config.AppConfig.SESConfigurationSet != "" {
		input.ConfigurationSetName = &config.AppConfig.SESConfigurationSet
	}

	out, err := s.sesClient.SendEmail(ctx, input)
	if err != nil {
		return "", err
	}
	if out.MessageId == nil {
		return "", errors.New("SES returned empty message ID")
	}
	return *out.MessageId, nil
}

// BuildRawMIME constructs a strictly sanitized RFC 5322 MIME message (prevents CRLF/MIME header injection).
func BuildRawMIME(opts SESRawEmailOptions) ([]byte, error) {
	from := helpers.StripCRLF(opts.From)
	if _, err := mail.ParseAddress(from); err != nil {
		return nil, errors.New("invalid From address")
	}
	to := sanitizeAddressList(opts.To)
	cc := sanitizeAddressList(opts.Cc)
	replyTo := sanitizeAddressList(opts.ReplyTo)
	subject := helpers.StripCRLF(opts.Subject)

	var buf bytes.Buffer
	fmt.Fprintf(&buf, "From: %s\r\n", from)
	if len(to) > 0 {
		fmt.Fprintf(&buf, "To: %s\r\n", strings.Join(to, ", "))
	}
	if len(cc) > 0 {
		fmt.Fprintf(&buf, "Cc: %s\r\n", strings.Join(cc, ", "))
	}
	if len(replyTo) > 0 {
		fmt.Fprintf(&buf, "Reply-To: %s\r\n", strings.Join(replyTo, ", "))
	}
	if opts.MessageID != "" {
		fmt.Fprintf(&buf, "Message-ID: %s\r\n", helpers.StripCRLF(opts.MessageID))
	}
	if opts.InReplyTo != "" {
		fmt.Fprintf(&buf, "In-Reply-To: %s\r\n", helpers.StripCRLF(opts.InReplyTo))
	}
	if opts.ReferencesHDR != "" {
		fmt.Fprintf(&buf, "References: %s\r\n", helpers.StripCRLF(opts.ReferencesHDR))
	}
	fmt.Fprintf(&buf, "Subject: %s\r\n", mime.QEncoding.Encode("utf-8", subject))
	fmt.Fprintf(&buf, "MIME-Version: 1.0\r\n")

	mixedWriter := multipart.NewWriter(&buf)
	fmt.Fprintf(&buf, "Content-Type: multipart/mixed; boundary=%s\r\n\r\n", mixedWriter.Boundary())

	// Alternative body part
	altHeader := make(textproto.MIMEHeader)
	var altBuf bytes.Buffer
	altWriter := multipart.NewWriter(&altBuf)
	altHeader.Set("Content-Type", fmt.Sprintf("multipart/alternative; boundary=%s", altWriter.Boundary()))
	altPart, err := mixedWriter.CreatePart(altHeader)
	if err != nil {
		return nil, err
	}

	txtHdr := make(textproto.MIMEHeader)
	txtHdr.Set("Content-Type", "text/plain; charset=utf-8")
	txtHdr.Set("Content-Transfer-Encoding", "8bit")
	tp, _ := altWriter.CreatePart(txtHdr)
	_, _ = tp.Write([]byte(opts.BodyText))

	if opts.BodyHTML != nil && *opts.BodyHTML != "" {
		htmlHdr := make(textproto.MIMEHeader)
		htmlHdr.Set("Content-Type", "text/html; charset=utf-8")
		htmlHdr.Set("Content-Transfer-Encoding", "8bit")
		hp, _ := altWriter.CreatePart(htmlHdr)
		_, _ = hp.Write([]byte(*opts.BodyHTML))
	}
	_ = altWriter.Close()
	_, _ = altPart.Write(altBuf.Bytes())

	// Attachments (sanitized media type & RFC 2231/MIME escaped filename)
	for _, att := range opts.Attachments {
		cleanName := helpers.StripCRLF(filepath.Base(att.Filename))
		if cleanName == "" || cleanName == "." {
			cleanName = "attachment"
		}
		mediaType, _, err := mime.ParseMediaType(helpers.StripCRLF(att.Mime))
		if err != nil || mediaType == "" {
			mediaType = "application/octet-stream"
		}
		h := make(textproto.MIMEHeader)
		h.Set("Content-Type", mediaType)
		h.Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": cleanName}))
		h.Set("Content-Transfer-Encoding", "base64")
		part, err := mixedWriter.CreatePart(h)
		if err != nil {
			return nil, err
		}
		encoded := base64.StdEncoding.EncodeToString(att.Data)
		for i := 0; i < len(encoded); i += 76 {
			end := i + 76
			if end > len(encoded) {
				end = len(encoded)
			}
			_, _ = part.Write([]byte(encoded[i:end] + "\r\n"))
		}
	}

	_ = mixedWriter.Close()
	return buf.Bytes(), nil
}

// DownloadS3Object strictly validates bucket & prefix allowlist and caps downloaded bytes.
func (s *SESClientService) DownloadS3Object(bucket, key string) ([]byte, error) {
	if !s.IsConfigured() || s.s3Client == nil {
		return nil, errors.New("S3 client not configured")
	}
	if s.inboundBkt != "" && bucket != s.inboundBkt {
		return nil, errors.New("unauthorized S3 bucket")
	}
	cleanKey := strings.TrimPrefix(filepath.ToSlash(filepath.Clean("/"+key)), "/")
	if strings.Contains(cleanKey, "..") {
		return nil, errors.New("invalid S3 object key")
	}
	if s.inboundPref != "" && !strings.HasPrefix(cleanKey, strings.TrimPrefix(s.inboundPref, "/")) {
		return nil, errors.New("unauthorized S3 object prefix")
	}

	ctx, cancel := context.WithTimeout(context.Background(), SESCallTimeout)
	defer cancel()

	out, err := s.s3Client.GetObject(ctx, &s3.GetObjectInput{
		Bucket: &bucket,
		Key:    &cleanKey,
	})
	if err != nil {
		return nil, err
	}
	defer out.Body.Close()

	data, err := io.ReadAll(io.LimitReader(out.Body, MaxS3ObjectBytes+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > MaxS3ObjectBytes {
		return nil, errors.New("inbound email exceeds maximum size limit")
	}
	return data, nil
}

// SESIdentityStatus summarizes live domain verification, Easy DKIM, and Custom MAIL FROM status from AWS SESv2.
type SESIdentityStatus struct {
	VerifiedForSending bool
	VerificationStatus string
	DkimEnabled        bool
	DkimStatus         string
	DkimKeyLength      string
	DkimTokens         []string
	MailFromDomain     string
	MailFromStatus     string
}

// GetEmailIdentityStatus fetches live SESv2 domain identity, Easy DKIM, and MAIL FROM status for domain.
func (s *SESClientService) GetEmailIdentityStatus(ctx context.Context, domain string) (*SESIdentityStatus, error) {
	if !s.IsConfigured() {
		return nil, errors.New("AWS SES is not configured")
	}
	cleanDomain := strings.ToLower(strings.TrimSpace(domain))
	if cleanDomain == "" {
		return nil, errors.New("domain is required")
	}

	callCtx, cancel := context.WithTimeout(ctx, SESCallTimeout)
	defer cancel()

	out, err := s.sesClient.GetEmailIdentity(callCtx, &sesv2.GetEmailIdentityInput{
		EmailIdentity: &cleanDomain,
	})
	if err != nil {
		return nil, err
	}

	st := &SESIdentityStatus{
		VerifiedForSending: out.VerifiedForSendingStatus,
		VerificationStatus: string(out.VerificationStatus),
	}
	if out.DkimAttributes != nil {
		st.DkimEnabled = out.DkimAttributes.SigningEnabled
		st.DkimStatus = string(out.DkimAttributes.Status)
		st.DkimKeyLength = string(out.DkimAttributes.CurrentSigningKeyLength)
		st.DkimTokens = append([]string(nil), out.DkimAttributes.Tokens...)
	}
	if out.MailFromAttributes != nil {
		if out.MailFromAttributes.MailFromDomain != nil {
			st.MailFromDomain = *out.MailFromAttributes.MailFromDomain
		}
		st.MailFromStatus = string(out.MailFromAttributes.MailFromDomainStatus)
	}
	return st, nil
}
