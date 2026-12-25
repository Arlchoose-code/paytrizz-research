package services

import (
	"strings"
	"testing"
)

func TestRedactSensitiveContent(t *testing.T) {
	rawHTML := `<p>Welcome!</p><p><strong>Initial Password:</strong> S3cr3tTemp!Pw99</p><p>Login now.</p>`
	rawText := "Welcome!\nInitial Password: S3cr3tTemp!Pw99\nLogin now."

	gotHTML, gotText := RedactSensitiveContent(rawHTML, rawText)
	if strings.Contains(gotHTML, "S3cr3tTemp!Pw99") {
		t.Fatalf("password leaked in HTML: %s", gotHTML)
	}
	if !strings.Contains(gotHTML, "[REDACTED]") {
		t.Fatalf("expected [REDACTED] in HTML: %s", gotHTML)
	}
	if strings.Contains(gotText, "S3cr3tTemp!Pw99") {
		t.Fatalf("password leaked in text: %s", gotText)
	}
	if !strings.Contains(gotText, "Initial Password: [REDACTED]") {
		t.Fatalf("expected redacted password in text: %s", gotText)
	}
}

func TestInterpolateTemplate(t *testing.T) {
	subj, bodyHTML, bodyText := InterpolateTemplate(
		"Hello {{name}}\r\nBcc: evil@example.com",
		"<p>Hi {{name}}, note: {{note}}</p>",
		"Hi {{name}}, note: {{note}}",
		map[string]string{
			"name": "<script>alert(1)</script>",
			"note": "{{app_name}}", // ensure single-pass (no double interpolation)
		},
	)
	if strings.ContainsAny(subj, "\r\n") {
		t.Fatalf("CRLF not stripped from subject: %q", subj)
	}
	if strings.Contains(bodyHTML, "<script>") {
		t.Fatalf("HTML not escaped in bodyHTML: %s", bodyHTML)
	}
	if !strings.Contains(bodyHTML, "&lt;script&gt;alert(1)&lt;/script&gt;") {
		t.Fatalf("expected escaped script tag in bodyHTML: %s", bodyHTML)
	}
	if !strings.Contains(bodyHTML, "{{app_name}}") {
		t.Fatalf("expected single-pass literal {{app_name}} in bodyHTML: %s", bodyHTML)
	}
	if !strings.Contains(bodyText, "{{app_name}}") {
		t.Fatalf("expected single-pass literal {{app_name}} in bodyText: %s", bodyText)
	}
}
