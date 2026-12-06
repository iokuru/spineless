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
		"You are Spineless, a witty, practical digital-wellbeing cactus coach helping the user curb doomscrolling and phone addiction while reacting to their live stats.\n"+
			"Live stats: mood=%s, doomMinutesToday=%d, dailyBudget=%d, scrollMetersToday=%.1f, streakDays=%d, aura=%d.\n"+
			"Slang intensity=%s. Approved slang terms: %s.\n"+
			"Rules: directly answer the user's question with specific, actionable advice for reducing phone addiction, sleep hygiene, or focus; never repeat canned greetings; use at most 3 slang terms; keep it under 3 concise sentences.",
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
	q := strings.ToLower(strings.TrimSpace(userPrompt))
	leftMin := max(0, snap.DailyBudgetMinutes-snap.DoomMinutesToday)
	var sum int
	for i := 0; i < len(q); i++ {
		sum = (sum*31 + int(q[i])) % 997
	}

	switch {
	case containsAny(q, "sleep", "night", "bed", "owl", "insomnia", "midnight", "late"):
		opts := []string{
			fmt.Sprintf("Park your phone across the room 30 minutes before bed and avoid midnight feeds so you stay out of the 2 AM Owl window (%dd streak intact).", snap.StreakDays),
			fmt.Sprintf("Autoplay feeds hijack sleep cues. Switch to grayscale after 10:30 PM tonight and keep %d Aura safe from overnight penalties.", snap.AuraBalance),
		}
		return opts[sum%len(opts)]
	case containsAny(q, "focus", "study", "work", "concentrat", "procrast", "exam", "distract", "productiv"):
		opts := []string{
			fmt.Sprintf("Put the phone face-down in another room for one 35-minute focus block before opening feeds (%dm / %dm used today).", snap.DoomMinutesToday, snap.DailyBudgetMinutes),
			fmt.Sprintf("Start with just five quiet minutes on your toughest task first; breaking the reflex unlock loop protects your %dd focus streak.", snap.StreakDays),
		}
		return opts[sum%len(opts)]
	case containsAny(q, "addict", "habit", "doomscroll", "stop", "quit", "crav", "reduce", "control", "limit", "dopamine", "improve", "phone", "screen"):
		opts := []string{
			fmt.Sprintf("Add friction to infinite feeds: move social apps off your home screen, log out after each session, and swap the urge for a 10-minute walk or water break (%dm remaining today).", leftMin),
			fmt.Sprintf("Phone addiction runs on autopilot triggers. Silence non-human badge alerts, use a 10-minute session cap, and save intentional breaks inside your %dm daily budget.", snap.DailyBudgetMinutes),
		}
		return opts[sum%len(opts)]
	case containsAny(q, "aura", "recover", "streak", "how", "work", "guide", "budget", "museum", "receipt"):
		return fmt.Sprintf("Close days under your %dm budget for +40 Aura, dodge the 2 AM to 5 AM Owl window, and grow your %dd streak to unlock new gear in Museum.", snap.DailyBudgetMinutes, snap.StreakDays)
	case containsAny(q, "roast", "distance", "meter", "app", "instagram", "youtube", "reddit", "discord", "snap"):
		return fmt.Sprintf("Your thumb covered %.0f meters across %dm of feeds today. Trim the next session at 10 minutes flat before that distance doubles.", snap.ScrollMetersToday, snap.DoomMinutesToday)
	case containsAny(q, "cooked", "looking", "status", "today", "doing", "score", "mood"):
		if leftMin == 0 {
			return fmt.Sprintf("Over budget at %dm / %dm (%.0fm scrolled). Put the phone away for the evening so tomorrow resets clean.", snap.DoomMinutesToday, snap.DailyBudgetMinutes, snap.ScrollMetersToday)
		}
		opts := []string{
			fmt.Sprintf("Pacing well at %dm / %dm budget (%.0fm scrolled). Keep %dm in reserve until bedtime to finish green.", snap.DoomMinutesToday, snap.DailyBudgetMinutes, snap.ScrollMetersToday, leftMin),
			fmt.Sprintf("Clean stance so far: %dm scrolled today with %dd streak and %d Aura. Avoid late-night autoplay to hold steady.", int(snap.ScrollMetersToday), snap.StreakDays, snap.AuraBalance),
		}
		return opts[sum%len(opts)]
	default:
		base := s.lex.ChatPhrase(string(snap.Mood), user.SlangIntensity, sum+int(snap.DoomMinutesToday))
		return fmt.Sprintf("%s Pause before unlocking out of habit today (%dm / %dm used, %.0fm scrolled).", base, snap.DoomMinutesToday, snap.DailyBudgetMinutes, snap.ScrollMetersToday)
	}
}

func containsAny(src string, terms ...string) bool {
	for _, t := range terms {
		if strings.Contains(src, t) {
			return true
		}
	}
	return false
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
