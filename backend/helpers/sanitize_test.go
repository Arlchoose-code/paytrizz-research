package helpers

import "testing"

func TestValidateSafeURL(t *testing.T) {
	cases := []struct {
		name          string
		raw           string
		allowRelative bool
		allowMailto   bool
		want          bool
	}{
		{"empty allowed", "", false, false, true},
		{"https ok", "https://paytrizz.com/models/noe-1", false, false, true},
		{"http ok", "http://localhost:3000", false, false, true},
		{"javascript rejected", "javascript:alert(1)", true, true, false},
		{"data rejected", "data:text/html,<script>alert(1)</script>", true, true, false},
		{"vbscript rejected", "vbscript:msgbox(1)", true, true, false},
		{"crlf rejected", "https://example.com\r\nSet-Cookie: a=b", true, true, false},
		{"protocol relative rejected", "//evil.com/x", true, true, false},
		{"relative allowed", "/models/noe-1", true, false, true},
		{"relative rejected when disallowed", "/models/noe-1", false, false, false},
		{"mailto allowed", "mailto:hello@paytrizz.com", false, true, true},
		{"mailto rejected when disallowed", "mailto:hello@paytrizz.com", false, false, false},
		{"https missing host rejected", "https:///path", false, false, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := ValidateSafeURL(tc.raw, tc.allowRelative, tc.allowMailto); got != tc.want {
				t.Errorf("ValidateSafeURL(%q, %v, %v) = %v, want %v", tc.raw, tc.allowRelative, tc.allowMailto, got, tc.want)
			}
		})
	}
}

func TestNeutralizeCSVCell(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"", ""},
		{"normal@paytrizz.com", "normal@paytrizz.com"},
		{"=SUM(A1:A2)", "'=SUM(A1:A2)"},
		{"+1234", "'+1234"},
		{"-1234", "'-1234"},
		{"@cmd|'/C calc'!A0", "'@cmd|'/C calc'!A0"},
		{"\t=1+1", "'\t=1+1"},
		{"\r=1+1", "'\r=1+1"},
	}
	for _, tc := range cases {
		if got := NeutralizeCSVCell(tc.in); got != tc.want {
			t.Errorf("NeutralizeCSVCell(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestStripCRLF(t *testing.T) {
	if got := StripCRLF("  Hello\r\nBcc: evil@x.com\x00  "); got != "HelloBcc: evil@x.com" {
		t.Fatalf("unexpected StripCRLF result: %q", got)
	}
}

func TestHTMLToPlainText(t *testing.T) {
	in := "<p>Hello &amp; welcome</p><br/><h2>Title</h2><div>Line &lt;2&gt;</div>"
	want := "Hello & welcome\nTitle\nLine <2>"
	if got := HTMLToPlainText(in); got != want {
		t.Fatalf("HTMLToPlainText = %q, want %q", got, want)
	}
}

func TestTruncateRunes(t *testing.T) {
	in := "Halo dunia riset AI 中文测试"
	got := TruncateRunes(in, 10)
	if got != "Halo dunia..." {
		t.Fatalf("TruncateRunes = %q, want %q", got, "Halo dunia...")
	}
	if got := TruncateRunes("short", 10); got != "short" {
		t.Fatalf("TruncateRunes short = %q, want %q", got, "short")
	}
}
