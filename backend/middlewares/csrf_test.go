package middlewares

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func setupCSRFRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(CSRFProtection())
	r.GET("/test", func(c *gin.Context) { c.Status(http.StatusOK) })
	r.POST("/test", func(c *gin.Context) { c.Status(http.StatusOK) })
	return r
}

func TestCSRFProtection(t *testing.T) {
	r := setupCSRFRouter()

	t.Run("GET passes without CSRF", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/test", nil)
		req.AddCookie(&http.Cookie{Name: "access_token", Value: "tok"})
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", w.Code)
		}
	})

	t.Run("POST without access cookie passes", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/test", nil)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", w.Code)
		}
	})

	t.Run("POST with access cookie and missing CSRF rejected", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/test", nil)
		req.AddCookie(&http.Cookie{Name: "access_token", Value: "tok"})
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", w.Code)
		}
	})

	t.Run("POST with mismatched CSRF rejected", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/test", nil)
		req.AddCookie(&http.Cookie{Name: "access_token", Value: "tok"})
		req.AddCookie(&http.Cookie{Name: "csrf_token", Value: "abc"})
		req.Header.Set("X-CSRF-Token", "xyz")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Fatalf("got %d, want 403", w.Code)
		}
	})

	t.Run("POST with matching CSRF passes", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/test", nil)
		req.AddCookie(&http.Cookie{Name: "access_token", Value: "tok"})
		req.AddCookie(&http.Cookie{Name: "csrf_token", Value: "secret-token-123"})
		req.Header.Set("X-CSRF-Token", "secret-token-123")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("got %d, want 200", w.Code)
		}
	})
}
