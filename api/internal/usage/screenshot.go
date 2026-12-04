package usage

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"google.golang.org/genai"

	"github.com/iokuru/spineless/api/internal/api/gen"
)

type ScreenshotParser struct {
	geminiKey string
}

func NewScreenshotParser(geminiKey string) *ScreenshotParser {
	return &ScreenshotParser{geminiKey: geminiKey}
}

func (p *ScreenshotParser) Parse(ctx context.Context, req gen.ScreenshotUploadRequest) ([]gen.ParsedAppDuration, bool, error) {
	rawBase64 := req.ImageBase64
	if idx := strings.Index(rawBase64, ","); idx != -1 {
		rawBase64 = rawBase64[idx+1:]
	}
	imgBytes, err := base64.StdEncoding.DecodeString(rawBase64)
	if err != nil || len(imgBytes) == 0 {
		return nil, true, fmt.Errorf("invalid base64 image")
	}

	if p.geminiKey == "" {
		return scriptedScreenshotFallback(), true, nil
	}

	client, err := genai.NewClient(ctx, &genai.ClientConfig{
		APIKey:  p.geminiKey,
		Backend: genai.BackendGeminiAPI,
	})
	if err != nil {
		return scriptedScreenshotFallback(), true, nil
	}

	mime := req.MimeType
	if mime == "" {
		mime = "image/png"
	}

	prompt := `Extract screen time app durations from this iOS or Android Screen Time screenshot.
Return strictly a JSON array of objects with keys "appOrDomain" (lowercase app or domain name) and "minutes" (integer).`

	resp, err := client.Models.GenerateContent(ctx, "gemini-2.5-flash", []*genai.Content{
		{
			Role: "user",
			Parts: []*genai.Part{
				{Text: prompt},
				{InlineData: &genai.Blob{MIMEType: mime, Data: imgBytes}},
			},
		},
	}, nil)
	if err != nil || resp == nil {
		return scriptedScreenshotFallback(), true, nil
	}

	text := strings.TrimSpace(resp.Text())
	text = strings.TrimPrefix(text, "```json")
	text = strings.TrimPrefix(text, "```")
	text = strings.TrimSuffix(text, "```")

	var parsed []gen.ParsedAppDuration
	if err := json.Unmarshal([]byte(strings.TrimSpace(text)), &parsed); err != nil || len(parsed) == 0 {
		return scriptedScreenshotFallback(), true, nil
	}
	return parsed, false, nil
}

func scriptedScreenshotFallback() []gen.ParsedAppDuration {
	return []gen.ParsedAppDuration{
		{AppOrDomain: "tiktok.com", Minutes: 48},
		{AppOrDomain: "instagram.com", Minutes: 27},
	}
}

func ParsedAppsToEvents(parsed []gen.ParsedAppDuration) []gen.UsageEventInput {
	now := time.Now().UTC()
	out := make([]gen.UsageEventInput, 0, len(parsed))
	for _, item := range parsed {
		if item.Minutes <= 0 {
			continue
		}
		durSec := item.Minutes * 60
		out = append(out, gen.UsageEventInput{
			ClientEventId:   "screenshot-" + uuid.NewString(),
			Source:          gen.Screenshot,
			AppOrDomain:     item.AppOrDomain,
			StartedAt:       now.Add(-time.Duration(durSec) * time.Second),
			EndedAt:         now,
			DurationSeconds: durSec,
			ScrollMeters:    float64(item.Minutes) * 2.4,
		})
	}
	return out
}
