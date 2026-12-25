package helpers

import "testing"

func TestGenerateNumericOTP(t *testing.T) {
	code, err := GenerateNumericOTP(6)
	if err != nil {
		t.Fatalf("GenerateNumericOTP failed: %v", err)
	}
	if len(code) != 6 {
		t.Fatalf("expected 6 digits, got %q", code)
	}
	for _, ch := range code {
		if ch < '0' || ch > '9' {
			t.Fatalf("non-digit character in OTP: %q", code)
		}
	}
}

func TestMaskEmail(t *testing.T) {
	got := MaskEmail("syahrul@gmail.com")
	if got != "sy***l@gmail.com" {
		t.Fatalf("unexpected mask: %s", got)
	}
	if MaskEmail("a@b.com") != "a***@b.com" {
		t.Fatalf("unexpected short mask: %s", MaskEmail("a@b.com"))
	}
}

func TestRecoveryCodes(t *testing.T) {
	plain, hashes, err := GenerateRecoveryCodes(8)
	if err != nil {
		t.Fatalf("GenerateRecoveryCodes failed: %v", err)
	}
	if len(plain) != 8 || len(hashes) != 8 {
		t.Fatalf("expected 8 codes, got %d / %d", len(plain), len(hashes))
	}
	if SHA256Hex(NormalizeRecoveryCode(plain[0])) != hashes[0] {
		t.Fatal("normalized recovery code hash mismatch")
	}
}
