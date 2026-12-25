package services

import (
	"encoding/json"
	"sync"
	"time"
)

const MaxSSEClientsPerUser = 8

type sseClient struct {
	userID  uint64
	isAdmin bool
	ch      chan []byte
}

// SSEHub enforces strict user/admin scoping (NO BroadcastAll for mail data!).
type SSEHub struct {
	mu      sync.RWMutex
	clients map[*sseClient]struct{}
	byUser  map[uint64]map[*sseClient]struct{}
	stopCh  chan struct{}
	once    sync.Once
}

var GlobalSSEHub = NewSSEHub()

func NewSSEHub() *SSEHub {
	h := &SSEHub{
		clients: make(map[*sseClient]struct{}),
		byUser:  make(map[uint64]map[*sseClient]struct{}),
		stopCh:  make(chan struct{}),
	}
	go h.heartbeat()
	return h
}

func (h *SSEHub) heartbeat() {
	ticker := time.NewTicker(25 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			h.mu.RLock()
			msg := []byte("event: ping\ndata: {}\n\n")
			for c := range h.clients {
				select {
				case c.ch <- msg:
				default:
				}
			}
			h.mu.RUnlock()
		case <-h.stopCh:
			return
		}
	}
}

func (h *SSEHub) Stop() {
	h.once.Do(func() { close(h.stopCh) })
}

func (h *SSEHub) Register(userID uint64, isAdmin bool) (<-chan []byte, func()) {
	c := &sseClient{
		userID:  userID,
		isAdmin: isAdmin,
		ch:      make(chan []byte, 32),
	}
	h.mu.Lock()
	if h.byUser[userID] == nil {
		h.byUser[userID] = make(map[*sseClient]struct{})
	}
	if len(h.byUser[userID]) >= MaxSSEClientsPerUser {
		for old := range h.byUser[userID] {
			delete(h.byUser[userID], old)
			delete(h.clients, old)
			close(old.ch)
			break
		}
	}
	h.clients[c] = struct{}{}
	h.byUser[userID][c] = struct{}{}
	h.mu.Unlock()

	unregister := func() {
		h.mu.Lock()
		if _, ok := h.clients[c]; ok {
			delete(h.clients, c)
			if set := h.byUser[userID]; set != nil {
				delete(set, c)
				if len(set) == 0 {
					delete(h.byUser, userID)
				}
			}
			close(c.ch)
		}
		h.mu.Unlock()
	}
	return c.ch, unregister
}

func formatSSE(event string, payload interface{}) []byte {
	b, err := json.Marshal(payload)
	if err != nil {
		return nil
	}
	return []byte("event: " + event + "\ndata: " + string(b) + "\n\n")
}

func (h *SSEHub) BroadcastUser(userID uint64, event string, payload interface{}) {
	raw := formatSSE(event, payload)
	if raw == nil {
		return
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	for c := range h.byUser[userID] {
		select {
		case c.ch <- raw:
		default:
		}
	}
}

func (h *SSEHub) BroadcastAdmins(event string, payload interface{}) {
	raw := formatSSE(event, payload)
	if raw == nil {
		return
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	for c := range h.clients {
		if c.isAdmin {
			select {
			case c.ch <- raw:
			default:
			}
		}
	}
}
