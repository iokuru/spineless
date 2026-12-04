package jobs

import (
	"context"
	"fmt"
	"log/slog"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/riverqueue/river"
	"github.com/riverqueue/river/riverdriver/riverpgxv5"
	"github.com/riverqueue/river/rivermigrate"

	"github.com/iokuru/spineless/api/internal/receipts"
)

type GenerateReceiptArgs struct {
	UserID string `json:"user_id"`
}

func (GenerateReceiptArgs) Kind() string {
	return "generate_receipt"
}

type GenerateReceiptWorker struct {
	river.WorkerDefaults[GenerateReceiptArgs]
	svc *receipts.Service
	log *slog.Logger
}

func (w *GenerateReceiptWorker) Work(ctx context.Context, job *river.Job[GenerateReceiptArgs]) error {
	uid, err := uuid.Parse(job.Args.UserID)
	if err != nil {
		return fmt.Errorf("invalid user id: %w", err)
	}
	_, err = w.svc.GenerateForUser(ctx, uid)
	if err != nil {
		w.log.Error("receipt job failed", "user_id", job.Args.UserID, "err", err)
		return err
	}
	return nil
}

func StartRiver(ctx context.Context, pool *pgxpool.Pool, receiptSvc *receipts.Service, log *slog.Logger) (*river.Client[pgx.Tx], error) {
	driver := riverpgxv5.New(pool)
	migrator, err := rivermigrate.New(driver, nil)
	if err != nil {
		return nil, fmt.Errorf("init river migrator: %w", err)
	}
	if _, err := migrator.Migrate(ctx, rivermigrate.DirectionUp, nil); err != nil {
		return nil, fmt.Errorf("run river migrations: %w", err)
	}

	workers := river.NewWorkers()
	river.AddWorker(workers, &GenerateReceiptWorker{svc: receiptSvc, log: log})

	client, err := river.NewClient(driver, &river.Config{
		Queues: map[string]river.QueueConfig{
			river.QueueDefault: {MaxWorkers: 4},
		},
		Workers: workers,
	})
	if err != nil {
		return nil, fmt.Errorf("create river client: %w", err)
	}

	if err := client.Start(ctx); err != nil {
		return nil, fmt.Errorf("start river client: %w", err)
	}
	return client, nil
}
