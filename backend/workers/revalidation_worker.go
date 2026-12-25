package workers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"sync"
	"time"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/models"
	"paytrizz-research-backend/structs"

	"gorm.io/gorm"
)

type RevalidationWorker struct {
	db     *gorm.DB
	client *http.Client
	stopCh chan struct{}
	once   sync.Once
	wg     sync.WaitGroup
}

func NewRevalidationWorker(db *gorm.DB) *RevalidationWorker {
	return &RevalidationWorker{
		db:     db,
		client: &http.Client{Timeout: 5 * time.Second},
		stopCh: make(chan struct{}),
	}
}

func (w *RevalidationWorker) Start() {
	w.wg.Add(1)
	go func() {
		defer w.wg.Done()
		ticker := time.NewTicker(4 * time.Second)
		defer ticker.Stop()
		var lastSched time.Time
		for {
			select {
			case <-ticker.C:
				w.recoverStuck()
				w.processPending()
				if time.Since(lastSched) >= 15*time.Second {
					lastSched = time.Now()
					w.processScheduledPublishing()
				}
			case <-w.stopCh:
				return
			}
		}
	}()
	log.Println("[Worker] RevalidationWorker started (4s interval + 15s scheduled publisher)")
}

func (w *RevalidationWorker) processScheduledPublishing() {
	now := time.Now()
	enqueue := func(tag string) {
		_ = w.db.Create(&models.RevalidationJob{
			Tag:           tag,
			Status:        models.RevalidationPending,
			NextAttemptAt: now,
		}).Error
	}

	resM := w.db.Model(&models.AIModel{}).
		Where("status = ? AND scheduled_publish_at IS NOT NULL AND scheduled_publish_at <= ?", "draft", now).
		Updates(map[string]interface{}{"status": "published", "published_at": now, "scheduled_publish_at": nil})
	if resM.RowsAffected > 0 {
		log.Printf("[Scheduler] Published %d scheduled AI model(s)", resM.RowsAffected)
		enqueue("models")
		enqueue("sitemap")
	}

	resW := w.db.Model(&models.WorkProject{}).
		Where("status = ? AND scheduled_publish_at IS NOT NULL AND scheduled_publish_at <= ?", "draft", now).
		Updates(map[string]interface{}{"status": "published", "published_at": now, "scheduled_publish_at": nil})
	if resW.RowsAffected > 0 {
		log.Printf("[Scheduler] Published %d scheduled work project(s)", resW.RowsAffected)
		enqueue("work")
		enqueue("sitemap")
	}

	resP := w.db.Model(&models.Publication{}).
		Where("status = ? AND scheduled_publish_at IS NOT NULL AND scheduled_publish_at <= ?", "draft", now).
		Updates(map[string]interface{}{"status": "published", "published_at": now, "scheduled_publish_at": nil})
	if resP.RowsAffected > 0 {
		log.Printf("[Scheduler] Published %d scheduled publication(s)", resP.RowsAffected)
		enqueue("publications")
		enqueue("sitemap")
	}
}

func (w *RevalidationWorker) Stop() {
	w.once.Do(func() { close(w.stopCh) })
	w.wg.Wait()
}

func (w *RevalidationWorker) recoverStuck() {
	cutoff := time.Now().Add(-5 * time.Minute)
	w.db.Model(&models.RevalidationJob{}).
		Where("status = ? AND updated_at < ?", models.RevalidationProcessing, cutoff).
		Updates(map[string]interface{}{"status": models.RevalidationPending, "next_attempt_at": time.Now()})
}

func (w *RevalidationWorker) processPending() {
	var jobs []models.RevalidationJob
	if err := w.db.Where("status = ? AND next_attempt_at <= ?", models.RevalidationPending, time.Now()).
		Limit(10).Find(&jobs).Error; err != nil || len(jobs) == 0 {
		return
	}
	for _, job := range jobs {
		res := w.db.Model(&models.RevalidationJob{}).
			Where("id = ? AND status = ?", job.ID, models.RevalidationPending).
			Update("status", models.RevalidationProcessing)
		if res.Error != nil || res.RowsAffected != 1 {
			continue
		}
		w.processOne(job)
	}
}

func (w *RevalidationWorker) processOne(job models.RevalidationJob) {
	if config.AppConfig == nil || config.AppConfig.FrontendURL == "" {
		w.markFailed(job, "FRONTEND_URL not configured")
		return
	}
	payload := structs.NextRevalidatePayload{
		Secret: config.AppConfig.NextjsRevalidateSecret,
		Tag:    job.Tag,
		Path:   job.Path,
	}
	body, err := json.Marshal(payload)
	if err != nil {
		w.markFailed(job, err.Error())
		return
	}
	resp, err := w.client.Post(config.AppConfig.FrontendURL+"/api/revalidate", "application/json", bytes.NewReader(body))
	if err != nil {
		w.markFailed(job, err.Error())
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		now := time.Now()
		w.db.Model(&models.RevalidationJob{}).Where("id = ?", job.ID).Updates(map[string]interface{}{
			"status":       models.RevalidationDone,
			"processed_at": &now,
			"last_error":   nil,
		})
		return
	}
	w.markFailed(job, fmt.Sprintf("Next.js returned HTTP %d", resp.StatusCode))
}

func (w *RevalidationWorker) markFailed(job models.RevalidationJob, errMsg string) {
	attempts := job.Attempts + 1
	status := models.RevalidationPending
	if attempts >= 5 {
		status = models.RevalidationFailed
	}
	shift := attempts
	if shift > 8 {
		shift = 8
	}
	next := time.Now().Add(time.Duration(1<<shift) * time.Second)
	w.db.Model(&models.RevalidationJob{}).Where("id = ?", job.ID).Updates(map[string]interface{}{
		"status":          status,
		"attempts":        attempts,
		"last_error":      errMsg,
		"next_attempt_at": next,
	})
}
