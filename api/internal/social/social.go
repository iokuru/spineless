package social

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"

	"github.com/iokuru/spineless/api/internal/api/gen"
	"github.com/iokuru/spineless/api/internal/auth"
	"github.com/iokuru/spineless/api/internal/db"
)

const leaderboardKey = "spineless:leaderboard:aura"

type Leaderboard struct {
	rdb *redis.Client
}

func NewLeaderboard(rdb *redis.Client) *Leaderboard {
	return &Leaderboard{rdb: rdb}
}

func (l *Leaderboard) UpdateScore(ctx context.Context, userID string, score int) {
	if l.rdb == nil {
		return
	}
	_ = l.rdb.ZAdd(ctx, leaderboardKey, redis.Z{
		Score:  float64(score),
		Member: userID,
	}).Err()
}

func (l *Leaderboard) CheckDashboardRateLimit(ctx context.Context, userID string) int {
	if l.rdb == nil {
		return 1
	}
	key := fmt.Sprintf("spineless:dashchecks:%s", userID)
	count, err := l.rdb.Incr(ctx, key).Result()
	if err != nil {
		return 1
	}
	if count == 1 {
		_ = l.rdb.Expire(ctx, key, 5*time.Minute).Err()
	}
	return int(count)
}

func (l *Leaderboard) SeedScores(ctx context.Context, users []db.User) {
	if l.rdb == nil || len(users) == 0 {
		return
	}
	members := make([]redis.Z, 0, len(users))
	for _, u := range users {
		members = append(members, redis.Z{
			Score:  float64(u.AuraBalance),
			Member: auth.FromPGUUID(u.ID).String(),
		})
	}
	_ = l.rdb.ZAdd(ctx, leaderboardKey, members...).Err()
}

func BuildFriendProfile(u db.User, mood gen.Mood, status gen.FriendProfileStatus) gen.FriendProfile {
	var cos *string
	if u.EquippedCosmetic.Valid {
		v := u.EquippedCosmetic.String
		cos = &v
	}
	return gen.FriendProfile{
		Id:               auth.FromPGUUID(u.ID).String(),
		Handle:           u.Handle,
		DisplayName:      u.DisplayName,
		Mood:             mood,
		AuraBalance:      int(u.AuraBalance),
		StreakDays:       int(u.StreakDays),
		EquippedCosmetic: cos,
		Status:           status,
	}
}

func ParseUUID(raw string) (uuid.UUID, error) {
	return uuid.Parse(raw)
}
