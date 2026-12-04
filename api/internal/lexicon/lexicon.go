package lexicon

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

type Lexicon struct {
	Version       string                               `json:"version"`
	Intensities   []string                             `json:"intensities"`
	SlangTerms    []string                             `json:"slang_terms"`
	Statuses      map[string]StatusCopy                `json:"statuses"`
	Achievements  map[string]AchievementCopy           `json:"achievements"`
	Notifications map[string]map[string]string         `json:"notifications"`
	ChatPhrases   map[string]map[string][]string       `json:"chat_phrases"`
	Receipts      struct {
		Verdict map[string]map[string]string `json:"verdict"`
	} `json:"receipts"`
}

type StatusCopy struct {
	Label        map[string]string `json:"label"`
	Tagline      map[string]string `json:"tagline"`
	PlainEnglish string            `json:"plain_english"`
}

type AchievementCopy struct {
	Name        map[string]string `json:"name"`
	Description string            `json:"description"`
	UnlockLine  map[string]string `json:"unlock_line"`
}

func Load(customPath string) (*Lexicon, error) {
	candidates := []string{}
	if customPath != "" {
		candidates = append(candidates, customPath)
	}
	if envPath := os.Getenv("LEXICON_PATH"); envPath != "" {
		candidates = append(candidates, envPath)
	}
	candidates = append(candidates,
		filepath.Join("lexicon", "lexicon.json"),
		filepath.Join("..", "lexicon", "lexicon.json"),
		filepath.Join("..", "..", "lexicon", "lexicon.json"),
		filepath.Join("..", "..", "..", "lexicon", "lexicon.json"),
	)

	var data []byte
	var err error
	for _, p := range candidates {
		data, err = os.ReadFile(p)
		if err == nil {
			break
		}
	}
	if err != nil {
		return nil, fmt.Errorf("read lexicon: %w", err)
	}

	var lex Lexicon
	if err := json.Unmarshal(data, &lex); err != nil {
		return nil, fmt.Errorf("parse lexicon: %w", err)
	}
	return &lex, nil
}

func normalizeIntensity(intensity string) string {
	switch intensity {
	case "normal", "cooked", "fully_brainrot":
		return intensity
	default:
		return "cooked"
	}
}

func (l *Lexicon) StatusLabel(mood, intensity string) string {
	sc, ok := l.Statuses[mood]
	if !ok {
		return mood
	}
	if v, ok := sc.Label[normalizeIntensity(intensity)]; ok {
		return v
	}
	return mood
}

func (l *Lexicon) StatusTagline(mood, intensity string) string {
	sc, ok := l.Statuses[mood]
	if !ok {
		return ""
	}
	return sc.Tagline[normalizeIntensity(intensity)]
}

func (l *Lexicon) PlainEnglishStatus(mood string) string {
	if sc, ok := l.Statuses[mood]; ok {
		return sc.PlainEnglish
	}
	return ""
}

func (l *Lexicon) AchievementName(id, intensity string) string {
	ac, ok := l.Achievements[id]
	if !ok {
		return id
	}
	if v, ok := ac.Name[normalizeIntensity(intensity)]; ok {
		return v
	}
	return id
}

func (l *Lexicon) AchievementUnlockLine(id, intensity string) string {
	ac, ok := l.Achievements[id]
	if !ok {
		return ""
	}
	return ac.UnlockLine[normalizeIntensity(intensity)]
}

func (l *Lexicon) NotificationLine(trigger, intensity string) string {
	byIntensity, ok := l.Notifications[trigger]
	if !ok {
		return ""
	}
	return byIntensity[normalizeIntensity(intensity)]
}

func (l *Lexicon) ChatPhrase(mood, intensity string, index int) string {
	byIntensity, ok := l.ChatPhrases[mood]
	if !ok {
		return "Put the phone down and hydrate."
	}
	phrases := byIntensity[normalizeIntensity(intensity)]
	if len(phrases) == 0 {
		return "Put the phone down and hydrate."
	}
	if index < 0 {
		index = -index
	}
	return phrases[index%len(phrases)]
}

func (l *Lexicon) ReceiptVerdict(mood, intensity string) string {
	byIntensity, ok := l.Receipts.Verdict[mood]
	if !ok {
		return "WEEKLY AUDIT COMPLETE."
	}
	return byIntensity[normalizeIntensity(intensity)]
}

func (l *Lexicon) CountSlangTerms(text string) int {
	lower := strings.ToLower(text)
	count := 0
	for _, term := range l.SlangTerms {
		if strings.Contains(lower, strings.ToLower(term)) {
			count++
		}
	}
	return count
}

func (l *Lexicon) RawJSON() ([]byte, error) {
	return json.Marshal(l)
}
