package services

import (
	"encoding/json"
	"log"
	"sync"
	"time"

	"paytrizz-research-backend/helpers"
	"paytrizz-research-backend/models"

	"github.com/gin-gonic/gin"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

type AuditService struct {
	db     *gorm.DB
	ch     chan models.AuditLog
	wg     sync.WaitGroup
	stopCh chan struct{}
	once   sync.Once
}

func NewAuditService(db *gorm.DB) *AuditService {
	s := &AuditService{
		db:     db,
		ch:     make(chan models.AuditLog, 512),
		stopCh: make(chan struct{}),
	}
	s.wg.Add(1)
	go s.run()
	return s
}

func (s *AuditService) run() {
	defer s.wg.Done()
	for {
		select {
		case entry := <-s.ch:
			if err := s.db.Create(&entry).Error; err != nil {
				log.Printf("[AuditService] Failed to write audit log: %v", err)
			}
		case <-s.stopCh:
			for {
				select {
				case entry := <-s.ch:
					_ = s.db.Create(&entry).Error
				default:
					return
				}
			}
		}
	}
}

func (s *AuditService) Stop() {
	s.once.Do(func() { close(s.stopCh) })
	s.wg.Wait()
}

func (s *AuditService) Log(actorID *uint64, module, action, entityType string, entityID *uint64, description string, meta interface{}, ip, userAgent string) {
	var metaJSON datatypes.JSON
	if meta != nil {
		if b, err := json.Marshal(meta); err == nil {
			metaJSON = datatypes.JSON(b)
		}
	}
	entry := models.AuditLog{
		ActorUserID: actorID,
		Module:      module,
		Action:      action,
		EntityType:  entityType,
		EntityID:    entityID,
		Description: helpers.TruncateRunes(description, 480),
		MetaJSON:    metaJSON,
		IP:          ip,
		UserAgent:   helpers.TruncateRunes(userAgent, 480),
		CreatedAt:   time.Now(),
	}
	select {
	case s.ch <- entry:
	default:
		log.Printf("[AuditService] Buffer full; writing synchronously for %s.%s", module, action)
		_ = s.db.Create(&entry).Error
	}
}

func (s *AuditService) LogContext(c *gin.Context, module, action, entityType string, entityID *uint64, description string, meta interface{}) {
	var actorPtr *uint64
	if uid, ok := helpers.GetUserID(c); ok {
		actorPtr = &uid
	}
	s.Log(actorPtr, module, action, entityType, entityID, description, meta, c.ClientIP(), c.GetHeader("User-Agent"))
}
