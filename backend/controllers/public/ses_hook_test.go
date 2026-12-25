package public

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestIsValidSNSHost(t *testing.T) {
	cases := []struct {
		url  string
		want bool
	}{
		{"https://sns.ap-southeast-1.amazonaws.com/SimpleNotificationService-abc.pem", true},
		{"https://sns.us-east-1.amazonaws.com/cert.pem", true},
		{"http://sns.us-east-1.amazonaws.com/cert.pem", false},
		{"https://sns.us-east-1.amazonaws.com:8443/cert.pem", false},
		{"https://sns.us-east-1.amazonaws.com.evil.com/cert.pem", false},
		{"https://evil.com/sns.us-east-1.amazonaws.com/cert.pem", false},
		{"https://169.254.169.254/latest/meta-data/", false},
	}
	for _, tc := range cases {
		if got := isValidSNSHost(tc.url); got != tc.want {
			t.Errorf("isValidSNSHost(%q) = %v, want %v", tc.url, got, tc.want)
		}
	}
}

func TestSESHookRejectsUnsignedPayload(t *testing.T) {
	gin.SetMode(gin.TestMode)
	ctrl := NewSESHookController(nil, nil, nil)
	r := gin.New()
	r.POST("/hooks/ses/inbound", ctrl.Inbound)

	payload := []byte(`{"Type":"Notification","MessageId":"1","TopicArn":"arn:aws:sns:us-east-1:123:test","Message":"{}","SigningCertURL":"https://evil.com/cert.pem","Signature":"AAAA","SignatureVersion":"2"}`)
	req := httptest.NewRequest(http.MethodPost, "/hooks/ses/inbound", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for untrusted SigningCertURL, got %d body=%s", w.Code, w.Body.String())
	}
}
