package helpers

import (
	"crypto/rand"
	"math/big"
	"strings"
)

// GenerateNumericOTP generates a cryptographically random N-digit numeric code (default 6).
func GenerateNumericOTP(digits int) (string, error) {
	if digits <= 0 {
		digits = 6
	}
	out := make([]byte, digits)
	ten := big.NewInt(10)
	for i := 0; i < digits; i++ {
		n, err := rand.Int(rand.Reader, ten)
		if err != nil {
			return "", err
		}
		out[i] = byte('0' + n.Int64())
	}
	return string(out), nil
}

// MaskEmail masks the local part of an email address for safe UI display (e.g. "sy***@gmail.com").
func MaskEmail(email string) string {
	clean := strings.TrimSpace(email)
	parts := strings.SplitN(clean, "@", 2)
	if len(parts) != 2 {
		return clean
	}
	local, domain := parts[0], parts[1]
	if len(local) <= 2 {
		return local[:1] + "***@" + domain
	}
	return local[:2] + "***" + local[len(local)-1:] + "@" + domain
}

const recoveryAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

// GenerateRecoveryCodes generates n human-readable XXXX-XXXX backup codes and their SHA-256 hashes.
func GenerateRecoveryCodes(n int) (plain []string, hashes []string, err error) {
	if n <= 0 {
		n = 8
	}
	plain = make([]string, n)
	hashes = make([]string, n)
	for i := 0; i < n; i++ {
		raw := make([]byte, 8)
		if _, err := rand.Read(raw); err != nil {
			return nil, nil, err
		}
		chars := make([]byte, 8)
		for j := 0; j < 8; j++ {
			chars[j] = recoveryAlphabet[int(raw[j])%len(recoveryAlphabet)]
		}
		formatted := string(chars[:4]) + "-" + string(chars[4:])
		plain[i] = formatted
		hashes[i] = SHA256Hex(NormalizeRecoveryCode(formatted))
	}
	return plain, hashes, nil
}

// NormalizeRecoveryCode normalizes dashes/spaces/case for recovery code comparison.
func NormalizeRecoveryCode(code string) string {
	r := strings.NewReplacer("-", "", " ", "")
	return strings.ToUpper(r.Replace(strings.TrimSpace(code)))
}
