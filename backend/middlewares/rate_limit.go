package middlewares

import (
	"fmt"
	"net/http"
	"paytrizz-research-backend/helpers"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type rateBucket struct {
	count    int
	expireAt time.Time
}

type RateLimiter struct {
	mu      sync.Mutex
	buckets map[string]*rateBucket
	limit   int
	window  time.Duration
	stopCh  chan struct{}
	once    sync.Once
}

func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	rl := &RateLimiter{
		buckets: make(map[string]*rateBucket),
		limit:   limit,
		window:  window,
		stopCh:  make(chan struct{}),
	}
	go func() {
		ticker := time.NewTicker(5 * time.Minute)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				rl.mu.Lock()
				now := time.Now()
				for k, v := range rl.buckets {
					if now.After(v.expireAt) {
						delete(rl.buckets, k)
					}
				}
				rl.mu.Unlock()
			case <-rl.stopCh:
				return
			}
		}
	}()
	return rl
}

func (rl *RateLimiter) Stop() {
	rl.once.Do(func() { close(rl.stopCh) })
}

func (rl *RateLimiter) Middleware(prefix string) gin.HandlerFunc {
	return func(c *gin.Context) {
		key := fmt.Sprintf("%s:%s", prefix, c.ClientIP())

		rl.mu.Lock()
		now := time.Now()
		b, exists := rl.buckets[key]
		if !exists || now.After(b.expireAt) {
			rl.buckets[key] = &rateBucket{count: 1, expireAt: now.Add(rl.window)}
			rl.mu.Unlock()
			c.Next()
			return
		}
		if b.count >= rl.limit {
			retryAfter := int(time.Until(b.expireAt).Seconds())
			if retryAfter < 1 {
				retryAfter = 1
			}
			rl.mu.Unlock()
			c.Writer.Header().Set("Retry-After", fmt.Sprintf("%d", retryAfter))
			helpers.RespondError(c, http.StatusTooManyRequests, fmt.Sprintf("Too many requests. Please try again in %d seconds.", retryAfter))
			c.Abort()
			return
		}
		b.count++
		rl.mu.Unlock()
		c.Next()
	}
}
