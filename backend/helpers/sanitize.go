package helpers

import (
	"encoding/json"
	"math"
	"net/url"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/microcosm-cc/bluemonday"
)

var (
	htmlPolicy         *bluemonday.Policy
	tagStripRegex      = regexp.MustCompile(`<[^>]*>`)
	subjectPrefixRegex = regexp.MustCompile(`(?i)^(?:\[(?:external|spam)\]\s*:?|(?:\b(?:re|fwd|fw|aw|sv|vs|balas|teruskan)(?:\[\d+\]|\(\d+\))?)\s*:\s*)`)
)

func init() {
	p := bluemonday.UGCPolicy()
	p.AllowTables()
	p.AllowStandardAttributes()
	p.AllowAttrs("class").Matching(regexp.MustCompile(`^[a-zA-Z0-9_\- ]+$`)).OnElements("code", "pre", "span")
	p.AllowURLSchemes("http", "https", "mailto")
	p.RequireNoReferrerOnLinks(true)
	p.AddTargetBlankToFullyQualifiedLinks(true)
	htmlPolicy = p
}

// SanitizeHTML sanitizes rich-text / email HTML safely allowing standard formatting & tables.
func SanitizeHTML(raw string) string {
	if raw == "" {
		return ""
	}
	return htmlPolicy.Sanitize(raw)
}

// StripCRLF strips CR, LF, and null bytes from headers and single-line text.
func StripCRLF(s string) string {
	s = strings.ReplaceAll(s, "\r", "")
	s = strings.ReplaceAll(s, "\n", "")
	s = strings.ReplaceAll(s, "\x00", "")
	return strings.TrimSpace(s)
}

// ValidateSafeURL allows only http, https, mailto (when permitted), or relative paths starting with /.
func ValidateSafeURL(raw string, allowRelative bool, allowMailto bool) bool {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return true
	}
	if strings.ContainsAny(trimmed, "\r\n\x00") {
		return false
	}
	if allowRelative && strings.HasPrefix(trimmed, "/") && !strings.HasPrefix(trimmed, "//") {
		return true
	}
	parsed, err := url.Parse(trimmed)
	if err != nil {
		return false
	}
	scheme := strings.ToLower(parsed.Scheme)
	if scheme == "http" || scheme == "https" {
		return parsed.Host != ""
	}
	if allowMailto && scheme == "mailto" {
		return parsed.Opaque != ""
	}
	return false
}

// NeutralizeCSVCell prevents spreadsheet formula injection (CWE-1236).
func NeutralizeCSVCell(s string) string {
	if s == "" {
		return ""
	}
	switch s[0] {
	case '=', '+', '-', '@', '\t', '\r':
		return "'" + s
	}
	return s
}

// TruncateRunes truncates a string cleanly on UTF-8 rune boundaries.
func TruncateRunes(s string, maxRunes int) string {
	s = strings.TrimSpace(s)
	if maxRunes <= 0 || utf8.RuneCountInString(s) <= maxRunes {
		return s
	}
	runes := []rune(s)
	return string(runes[:maxRunes]) + "..."
}

// EscapeLike escapes SQL LIKE wildcards (%, _, \).
func EscapeLike(s string) string {
	r := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return r.Replace(s)
}

// ComputeReadingMinutes computes reading duration from HTML or text at 200 wpm (min 1).
func ComputeReadingMinutes(htmlContent string) int {
	plain := tagStripRegex.ReplaceAllString(htmlContent, " ")
	words := len(strings.Fields(plain))
	if words == 0 {
		return 1
	}
	return int(math.Max(1, math.Ceil(float64(words)/200.0)))
}

// HTMLToPlainText converts simple HTML blocks to readable newline-preserved plain text.
func HTMLToPlainText(rawHTML string) string {
	s := rawHTML
	s = regexp.MustCompile(`(?i)<br\s*/?>`).ReplaceAllString(s, "\n")
	s = regexp.MustCompile(`(?i)</(p|div|li|tr|h[1-6]|blockquote)>`).ReplaceAllString(s, "\n")
	s = tagStripRegex.ReplaceAllString(s, "")
	s = strings.ReplaceAll(s, "&nbsp;", " ")
	s = strings.ReplaceAll(s, "&amp;", "&")
	s = strings.ReplaceAll(s, "&lt;", "<")
	s = strings.ReplaceAll(s, "&gt;", ">")
	s = strings.ReplaceAll(s, "&quot;", `"`)
	lines := strings.Split(s, "\n")
	var out []string
	for _, ln := range lines {
		t := strings.TrimSpace(ln)
		if t != "" {
			out = append(out, t)
		}
	}
	return strings.Join(out, "\n")
}

// CleanJSONString safely unmarshals a JSON-encoded string setting value.
func CleanJSONString(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	var s string
	if err := json.Unmarshal([]byte(trimmed), &s); err == nil {
		return s
	}
	return strings.Trim(trimmed, `"`)
}

// NormalizeMailSubject removes reply/forward prefixes iteratively.
func NormalizeMailSubject(subj string) string {
	s := strings.TrimSpace(subj)
	for {
		clean := strings.TrimSpace(subjectPrefixRegex.ReplaceAllString(s, ""))
		if clean == s {
			break
		}
		s = clean
	}
	return s
}

// SafeErrorMessage avoids leaking internal SQL or stack errors.
func SafeErrorMessage(fallback string) string {
	if fallback == "" {
		return "An unexpected error occurred"
	}
	return fallback
}
