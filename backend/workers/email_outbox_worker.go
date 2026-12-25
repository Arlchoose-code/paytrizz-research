package workers

import (
	"log"
	"sync"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/services"

	"gorm.io/gorm"
)

type EmailOutboxWorker struct {
	db            *gorm.DB
	outboxService *services.EmailOutboxService
	sesClient     *services.SESClientService
	stopCh        chan struct{}
	once          sync.Once
	wg            sync.WaitGroup
}

func NewEmailOutboxWorker(db *gorm.DB, outboxService *services.EmailOutboxService, sesClient *services.SESClientService) *EmailOutboxWorker {
	return &EmailOutboxWorker{
		db:            db,
		outboxService: outboxService,
		sesClient:     sesClient,
		stopCh:        make(chan struct{}),
	}
}

func (w *EmailOutboxWorker) Start() {
	w.wg.Add(1)
	go func() {
		defer w.wg.Done()
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				w.recoverStuck()
				w.processBatch()
			case <-w.stopCh:
				return
			}
		}
	}()
	log.Println("[Worker] EmailOutboxWorker started (5s interval)")
}

func (w *EmailOutboxWorker) Stop() {
	w.once.Do(func() { close(w.stopCh) })
	w.wg.Wait()
}

func (w *EmailOutboxWorker) recoverStuck() {
	cutoff := time.Now().Add(-5 * time.Minute)
	w.db.Model(&models.EmailOutbox{}).
		Where("status = ? AND updated_at < ?", "sending", cutoff).
		Updates(map[string]interface{}{"status": "failed", "next_attempt_at": time.Now()})
}

func (w *EmailOutboxWorker) processBatch() {
	var items []models.EmailOutbox
	now := time.Now()
	if err := w.db.Where("status IN ? AND next_attempt_at <= ? AND attempts < max_attempts", []string{"pending", "failed"}, now).
		Order("created_at ASC").
		Limit(10).
		Find(&items).Error; err != nil || len(items) == 0 {
		return
	}

	fromEmail := "noreply@paytrizz.com"
	if config.AppConfig != nil && config.AppConfig.SystemFromAddress != "" {
		fromEmail = config.AppConfig.SystemFromAddress
	}

	for _, item := range items {
		// Atomic claim
		res := w.db.Model(&models.EmailOutbox{}).
			Where("id = ? AND status IN ?", item.ID, []string{"pending", "failed"}).
			Update("status", "sending")
		if res.Error != nil || res.RowsAffected != 1 {
			continue
		}

		var replyTo []string
		if item.ReplyTo != nil && *item.ReplyTo != "" {
			replyTo = []string{*item.ReplyTo}
		}
		htmlBody := item.BodyHTML
		msgID, err := w.sesClient.SendRawMessage(services.SESRawEmailOptions{
			From:     fromEmail,
			To:       []string{item.ToEmail},
			ReplyTo:  replyTo,
			Subject:  item.Subject,
			BodyText: item.BodyText,
			BodyHTML: &htmlBody,
		})
		if err != nil {
			attempts := item.Attempts + 1
			backoff := time.Duration(1<<min(attempts, 8)) * 10 * time.Second
			errStr := err.Error()
			w.db.Model(&models.EmailOutbox{}).Where("id = ?", item.ID).Updates(map[string]interface{}{
				"status":          "failed",
				"attempts":        attempts,
				"last_error":      errStr,
				"next_attempt_at": time.Now().Add(backoff),
			})
			log.Printf("[EmailOutboxWorker] Failed ID %d (attempt %d): %v", item.ID, attempts, err)
			continue
		}

		sentAt := time.Now()
		w.db.Model(&models.EmailOutbox{}).Where("id = ?", item.ID).Updates(map[string]interface{}{
			"status":         "sent",
			"attempts":       item.Attempts + 1,
			"ses_message_id": msgID,
			"sent_at":        sentAt,
			"last_error":     nil,
		})

		// Always redact plaintext temporary passwords immediately after successful delivery
		_ = w.outboxService.RedactOutboxPassword(item.ID)
	}
}
