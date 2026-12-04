package jobs

import (
	"context"
	"log/slog"
)

type Notifier struct {
	enabled bool
	log     *slog.Logger
}

func NewNotifier(fcmCredsJSON string, log *slog.Logger) *Notifier {
	return &Notifier{
		enabled: fcmCredsJSON != "",
		log:     log,
	}
}

func (n *Notifier) SendPush(_ context.Context, pushToken, title, body string) {
	if !n.enabled || pushToken == "" {
		return
	}
	n.log.Info("push notification queued", "title", title, "body_len", len(body))
}
