package config

import (
	"log"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	AppEnv                    string
	AppPort                   string
	AppURL                    string
	FrontendURL               string
	WebmailURL                string
	AppName                   string
	TrustedProxies            []string
	RunWorkersInProcess       bool
	DBHost                    string
	DBPort                    string
	DBUser                    string
	DBPass                    string
	DBName                    string
	JWTSecret                 string
	NextjsRevalidateSecret    string
	CookieDomain              string
	TurnstileSiteKey          string
	TurnstileSecretKey        string
	TurnstileAllowedHostnames []string
	AWSRegion                 string
	AWSAccessKeyID            string
	AWSSecretAccessKey        string
	SESConfigurationSet       string
	SESInboundBucket          string
	SESInboundPrefix          string
	SESSNSTopicInbound        string
	SESSNSTopicEvents         string
	SESVerifySNSSignature     bool
	MailDomain                string
	SystemFromAddress         string
	SystemReplyTo             string
	PrivateStoragePath        string
	PublicStoragePath         string
	SeedAdminEmail            string
	SeedAdminPassword         string
	SeedDemoData              bool
}

var AppConfig *Config

func LoadConfig() *Config {
	if err := godotenv.Load(); err != nil {
		log.Println("Note: .env file not found; reading environment variables directly")
	}

	appEnv := strings.ToLower(getEnv("APP_ENV", "development"))
	frontendURL := strings.TrimRight(getEnv("FRONTEND_URL", "http://localhost:3000"), "/")
	webmailURL := strings.TrimRight(getEnv("WEBMAIL_URL", "http://webmail.localhost:3000"), "/")

	trustedRaw := getEnv("TRUSTED_PROXIES", "127.0.0.1,::1")
	var trusted []string
	for _, p := range strings.Split(trustedRaw, ",") {
		if trimmed := strings.TrimSpace(p); trimmed != "" {
			trusted = append(trusted, trimmed)
		}
	}

	turnstileHostsRaw := getEnv("TURNSTILE_ALLOWED_HOSTNAMES", "paytrizz.com,www.paytrizz.com,localhost")
	var turnstileHosts []string
	for _, h := range strings.Split(turnstileHostsRaw, ",") {
		if trimmed := strings.ToLower(strings.TrimSpace(h)); trimmed != "" {
			turnstileHosts = append(turnstileHosts, trimmed)
		}
	}

	AppConfig = &Config{
		AppEnv:                    appEnv,
		AppPort:                   getEnv("APP_PORT", "8080"),
		AppURL:                    strings.TrimRight(getEnv("APP_URL", "http://localhost:8080"), "/"),
		FrontendURL:               frontendURL,
		WebmailURL:                webmailURL,
		AppName:                   getEnv("APP_NAME", "PayTrizz Research"),
		TrustedProxies:            trusted,
		RunWorkersInProcess:       getBoolEnv("RUN_WORKERS_IN_PROCESS", true),
		DBHost:                    getEnv("DB_HOST", "127.0.0.1"),
		DBPort:                    getEnv("DB_PORT", "3306"),
		DBUser:                    getEnv("DB_USER", "root"),
		DBPass:                    getEnv("DB_PASS", ""),
		DBName:                    getEnv("DB_NAME", "paytrizz_research"),
		JWTSecret:                 getEnv("JWT_SECRET", ""),
		NextjsRevalidateSecret:    getEnv("NEXTJS_REVALIDATE_SECRET", ""),
		CookieDomain:              strings.TrimSpace(getEnv("COOKIE_DOMAIN", "")),
		TurnstileSiteKey:          strings.TrimSpace(getEnv("CLOUDFLARE_TURNSTILE_SITE_KEY", "")),
		TurnstileSecretKey:        strings.TrimSpace(getEnv("CLOUDFLARE_TURNSTILE_SECRET_KEY", "")),
		TurnstileAllowedHostnames: turnstileHosts,
		AWSRegion:                 getEnv("AWS_REGION", "ap-southeast-1"),
		AWSAccessKeyID:            strings.TrimSpace(getEnv("AWS_ACCESS_KEY_ID", "")),
		AWSSecretAccessKey:        strings.TrimSpace(getEnv("AWS_SECRET_ACCESS_KEY", "")),
		SESConfigurationSet:       strings.TrimSpace(getEnv("SES_CONFIGURATION_SET", "")),
		SESInboundBucket:          strings.TrimSpace(getEnv("SES_INBOUND_BUCKET", "")),
		SESInboundPrefix:          getEnv("SES_INBOUND_PREFIX", "inbound/"),
		SESSNSTopicInbound:        strings.TrimSpace(getEnv("SES_SNS_TOPIC_ARN_INBOUND", "")),
		SESSNSTopicEvents:         strings.TrimSpace(getEnv("SES_SNS_TOPIC_ARN_EVENTS", "")),
		SESVerifySNSSignature:     getBoolEnv("SES_VERIFY_SNS_SIGNATURE", true),
		MailDomain:                strings.ToLower(strings.TrimSpace(getEnv("MAIL_DOMAIN", "paytrizz.com"))),
		SystemFromAddress:         strings.ToLower(strings.TrimSpace(getEnv("SYSTEM_FROM_ADDRESS", "noreply@paytrizz.com"))),
		SystemReplyTo:             strings.ToLower(strings.TrimSpace(getEnv("SYSTEM_REPLY_TO", "hello@paytrizz.com"))),
		PrivateStoragePath:        getEnv("PRIVATE_STORAGE_PATH", "./storage/private"),
		PublicStoragePath:         getEnv("PUBLIC_STORAGE_PATH", "./storage/media"),
		SeedAdminEmail:            strings.ToLower(strings.TrimSpace(getEnv("SEED_ADMIN_EMAIL", "admin@paytrizz.com"))),
		SeedAdminPassword:         getEnv("SEED_ADMIN_PASSWORD", ""),
		SeedDemoData:              getBoolEnv("SEED_DEMO_DATA", appEnv != "production"),
	}

	if AppConfig.AppEnv == "production" {
		if len(AppConfig.JWTSecret) < 32 {
			log.Fatal("CRITICAL: JWT_SECRET must be set (>= 32 chars) in production")
		}
		if len(AppConfig.NextjsRevalidateSecret) < 32 {
			log.Fatal("CRITICAL: NEXTJS_REVALIDATE_SECRET must be set (>= 32 chars) in production")
		}
		if !AppConfig.SESVerifySNSSignature {
			log.Fatal("CRITICAL: SES_VERIFY_SNS_SIGNATURE cannot be disabled in production")
		}
	} else {
		if AppConfig.JWTSecret == "" {
			log.Fatal("JWT_SECRET is required in .env")
		}
		if AppConfig.NextjsRevalidateSecret == "" {
			log.Fatal("NEXTJS_REVALIDATE_SECRET is required in .env")
		}
	}

	return AppConfig
}

func (c *Config) IsProduction() bool {
	return c != nil && c.AppEnv == "production"
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}

func getBoolEnv(key string, fallback bool) bool {
	val := strings.ToLower(strings.TrimSpace(os.Getenv(key)))
	switch val {
	case "true", "1", "yes":
		return true
	case "false", "0", "no":
		return false
	default:
		return fallback
	}
}
