package helpers

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"math/big"
	"strings"
)

func GenerateRandomBytes(n int) ([]byte, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return nil, err
	}
	return b, nil
}

func GenerateURLSafeToken(byteLen int) (string, error) {
	b, err := GenerateRandomBytes(byteLen)
	if err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func SHA256Hex(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

// GenerateSecurePassword returns a CSPRNG password containing upper, lower, digit, and symbol.
func GenerateSecurePassword(length int) (string, error) {
	if length < 12 {
		length = 16
	}
	const (
		upper   = "ABCDEFGHJKLMNPQRSTUVWXYZ"
		lower   = "abcdefghijkmnopqrstuvwxyz"
		digits  = "23456789"
		symbols = "!@#$%^&*-_"
		all     = upper + lower + digits + symbols
	)

	pick := func(charset string) (byte, error) {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(charset))))
		if err != nil {
			return 0, err
		}
		return charset[n.Int64()], nil
	}

	out := make([]byte, length)
	required := []string{upper, lower, digits, symbols}
	for i, cs := range required {
		ch, err := pick(cs)
		if err != nil {
			return "", err
		}
		out[i] = ch
	}
	for i := len(required); i < length; i++ {
		ch, err := pick(all)
		if err != nil {
			return "", err
		}
		out[i] = ch
	}
	// Fisher-Yates shuffle with CSPRNG
	for i := len(out) - 1; i > 0; i-- {
		j, err := rand.Int(rand.Reader, big.NewInt(int64(i+1)))
		if err != nil {
			return "", err
		}
		out[i], out[j.Int64()] = out[j.Int64()], out[i]
	}
	return string(out), nil
}

// GenerateTicketCode returns an unpredictable CSPRNG ticket identifier (e.g., PRZ-2026-AB12CD34).
func GenerateTicketCode(prefix string, year int) (string, error) {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	var b strings.Builder
	for i := 0; i < 8; i++ {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(alphabet))))
		if err != nil {
			return "", err
		}
		b.WriteByte(alphabet[n.Int64()])
	}
	return fmt.Sprintf("%s-%d-%s", prefix, year, b.String()), nil
}
