package main

import (
	"log"
	"os"
	"os/signal"
	"syscall"

	"paytrizz-research-backend/config"
	"paytrizz-research-backend/services"
	"paytrizz-research-backend/workers"
)

func main() {
	config.LoadConfig()
	db := config.ConnectDatabase()

	outboxSvc := services.NewEmailOutboxService(db)
	sesSvc := services.NewSESClientService()

	outboxWorker := workers.NewEmailOutboxWorker(db, outboxSvc, sesSvc)
	mailWorker := workers.NewMailQueueWorker(db, nil, sesSvc)
	revalWorker := workers.NewRevalidationWorker(db)

	outboxWorker.Start()
	mailWorker.Start()
	revalWorker.Start()

	log.Println("[Worker] Standalone worker process running. Press Ctrl+C to stop.")
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig

	outboxWorker.Stop()
	mailWorker.Stop()
	revalWorker.Stop()
	log.Println("[Worker] Stopped cleanly.")
}
