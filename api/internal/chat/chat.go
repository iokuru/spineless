package chat

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"google.golang.org/genai"

	"github.com/iokuru/spineless/api/internal/api/gen"
	"github.com/iokuru/spineless/api/internal/auth"
	"github.com/iokuru/spineless/api/internal/db"
	"github.com/iokuru/spineless/api/internal/lexicon"
)

type Service struct {
	queries   *db.Queries
	lex       *lexicon.Lexicon
	geminiKey string
}

func NewService(queries *db.Queries, lex *lexicon.Lexicon, geminiKey string) *Service {
	return &Service{
		queries:   queries,
		lex:       lex,
		geminiKey: geminiKey,
	}
}

func BuildSystemPrompt(user db.User, snap gen.StatusSnapshot, lex *lexicon.Lexicon) string {
	slangList := strings.Join(lex.SlangTerms, ", ")
	return fmt.Sprintf(
		"You are Spineless, a witty, straight-talking pixel-art cactus reacting to the user's doomscroll stats.\n"+
			"Live stats: mood=%s, doomMinutesToday=%d, dailyBudget=%d, scrollMetersToday=%.1f, streakDays=%d, aura=%d.\n"+
			"Slang intensity=%s. Approved slang terms: %s.\n"+
			"Rules: use at most 3 slang terms in your reply, never explain the slang, no emoji spam, keep it under 3 sentences.",
		snap.Mood, snap.DoomMinutesToday, snap.DailyBudgetMinutes, snap.ScrollMetersToday,
		snap.StreakDays, snap.AuraBalance, user.SlangIntensity, slangList,
	)
}

func EnforceSlangLimit(text string, lex *lexicon.Lexicon, maxTerms int) string {
	if lex == nil || maxTerms <= 0 {
		return text
	}
	if lex.CountSlangTerms(text) <= maxTerms {
		return text
	}
	out := text
	used := 0
	for _, term := range lex.SlangTerms {
		if strings.Contains(strings.ToLower(out), strings.ToLower(term)) {
			used++
			if used > maxTerms {
				out = replaceCaseInsensitive(out, term, "screen time")
			}
		}
	}
	return out
}

func replaceCaseInsensitive(src, oldStr, newStr string) string {
	lowerSrc := strings.ToLower(src)
	lowerOld := strings.ToLower(oldStr)
	idx := strings.Index(lowerSrc, lowerOld)
	if idx == -1 {
		return src
	}
	return src[:idx] + newStr + src[idx+len(oldStr):]
}

func (s *Service) StreamReply(
	ctx context.Context,
	user db.User,
	snap gen.StatusSnapshot,
	userPrompt string,
	onDelta func(chunk string) error,
) (gen.ChatMessage, error) {
	_, err := s.queries.InsertChatMessage(ctx, db.InsertChatMessageParams{
		UserID:       user.ID,
		Role:         "user",
		Content:      userPrompt,
		PlainEnglish: pgtype.Text{Valid: false},
	})
	if err != nil {
		return gen.ChatMessage{}, fmt.Errorf("save user chat: %w", err)
	}

	var fullReply string
	if s.geminiKey != "" {
		fullReply, err = s.streamGemini(ctx, user, snap, userPrompt, onDelta)
		if err != nil {
			fullReply = ""
		}
	}

	if fullReply == "" {
		fullReply = s.scriptedReply(user, snap, userPrompt)
		words := strings.SplitAfter(fullReply, " ")
		for _, w := range words {
			if err := onDelta(w); err != nil {
				return gen.ChatMessage{}, err
			}
		}
	}

	fullReply = EnforceSlangLimit(strings.TrimSpace(fullReply), s.lex, 3)
	plain := s.buildPlainFallback(snap, fullReply)

	saved, err := s.queries.InsertChatMessage(ctx, db.InsertChatMessageParams{
		UserID:       user.ID,
		Role:         "cactus",
		Content:      fullReply,
		PlainEnglish: pgtype.Text{String: plain, Valid: true},
	})
	if err != nil {
		return gen.ChatMessage{}, fmt.Errorf("save cactus chat: %w", err)
	}

	return ToAPIMessage(saved), nil
}

func (s *Service) streamGemini(
	ctx context.Context,
	user db.User,
	snap gen.StatusSnapshot,
	userPrompt string,
	onDelta func(chunk string) error,
) (string, error) {
	client, err := genai.NewClient(ctx, &genai.ClientConfig{
		APIKey:  s.geminiKey,
		Backend: genai.BackendGeminiAPI,
	})
	if err != nil {
		return "", err
	}

	sysPrompt := BuildSystemPrompt(user, snap, s.lex)
	var b strings.Builder
	stream := client.Models.GenerateContentStream(ctx, "gemini-2.5-flash", []*genai.Content{
		{
			Role: "user",
			Parts: []*genai.Part{
				{Text: sysPrompt + "\n\nUser says: " + userPrompt},
			},
		},
	}, nil)

	for resp, err := range stream {
		if err != nil {
			return "", err
		}
		if resp == nil {
			continue
		}
		chunk := resp.Text()
		if chunk == "" {
			continue
		}
		b.WriteString(chunk)
		if err := onDelta(chunk); err != nil {
			return "", err
		}
	}
	return b.String(), nil
}

func (s *Service) scriptedReply(user db.User, snap gen.StatusSnapshot, userPrompt string) string {
	seed := len(userPrompt) + snap.DoomMinutesToday
	base := s.lex.ChatPhrase(string(snap.Mood), user.SlangIntensity, seed)
	return fmt.Sprintf("%s (%dm / %dm budget, %.0fm scrolled)", base, snap.DoomMinutesToday, snap.DailyBudgetMinutes, snap.ScrollMetersToday)
}

func (s *Service) buildPlainFallback(snap gen.StatusSnapshot, _ string) string {
	return fmt.Sprintf(
		"%s Today: %d of %d budget minutes used and %.0f meters scrolled.",
		s.lex.PlainEnglishStatus(string(snap.Mood)),
		snap.DoomMinutesToday,
		snap.DailyBudgetMinutes,
		snap.ScrollMetersToday,
	)
}

func (s *Service) ExplainMessage(ctx context.Context, userID uuid.UUID, messageID string, snap gen.StatusSnapshot) (gen.ChatMessage, error) {
	mid, err := uuid.Parse(messageID)
	if err != nil {
		return gen.ChatMessage{}, fmt.Errorf("invalid messageId")
	}
	msg, err := s.queries.GetChatMessageByID(ctx, db.GetChatMessageByIDParams{
		ID:     auth.ToPGUUID(mid),
		UserID: auth.ToPGUUID(userID),
	})
	if err != nil {
		return gen.ChatMessage{}, fmt.Errorf("message not found")
	}
	if msg.PlainEnglish.Valid && msg.PlainEnglish.String != "" {
		return ToAPIMessage(msg), nil
	}

	plain := s.buildPlainFallback(snap, msg.Content)
	if s.geminiKey != "" {
		if client, err := genai.NewClient(ctx, &genai.ClientConfig{
			APIKey:  s.geminiKey,
			Backend: genai.BackendGeminiAPI,
		}); err == nil {
			resp, err := client.Models.GenerateContent(ctx, "gemini-2.5-flash", []*genai.Content{
				{
					Role: "user",
					Parts: []*genai.Part{
						{Text: "Rewrite this message in clear, plain English with zero slang in one or two short sentences: " + msg.Content},
					},
				},
			}, nil)
			if err == nil && resp != nil && strings.TrimSpace(resp.Text()) != "" {
				plain = strings.TrimSpace(resp.Text())
			}
		}
	}

	updated, err := s.queries.UpdateChatPlainEnglish(ctx, db.UpdateChatPlainEnglishParams{
		ID:           msg.ID,
		UserID:       msg.UserID,
		PlainEnglish: pgtype.Text{String: plain, Valid: true},
	})
	if err != nil {
		return gen.ChatMessage{}, err
	}
	return ToAPIMessage(updated), nil
}

func ToAPIMessage(m db.ChatMessage) gen.ChatMessage {
	var plain *string
	if m.PlainEnglish.Valid {
		v := m.PlainEnglish.String
		plain = &v
	}
	created := time.Now().UTC()
	if m.CreatedAt.Valid {
		created = m.CreatedAt.Time
	}
	return gen.ChatMessage{
		Id:           auth.FromPGUUID(m.ID).String(),
		Role:         gen.ChatMessageRole(m.Role),
		Content:      m.Content,
		PlainEnglish: plain,
		CreatedAt:    created,
	}
}
