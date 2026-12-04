# Product Rules

## Cactus Mood Thresholds

Every user has a configurable daily doom budget (`dailyBudgetMinutes`, default 60). The status engine evaluates local time in the user's configured timezone (`timezone`, default `UTC`).

| Mood | Condition |
| --- | --- |
| `locked_in` | Under daily budget and longest single session under 30 minutes and zero late-night scrolling |
| `mid` | Over daily budget or single session of 30 minutes or more |
| `cooked` | 120 or more minutes on configured doom apps today |
| `terminally_online` | 240 or more minutes on configured doom apps today, or any tracked doom scroll between 02:00 and 05:00 local time |

## Aura Ledger Rules

`aura_ledger` is append-only in PostgreSQL (`BEFORE UPDATE OR DELETE` trigger rejects mutations). Balances floor at 0.

- `+50` base reward plus `10 * min(streakDays, 10)` for finishing a locked-in day under budget.
- `-15` when crossing from `locked_in` to `mid`.
- `-25` when crossing to `cooked`.
- `-40` when crossing to `terminally_online`.
- `-35` when late-night scrolling (`02:00` to `05:00` local time) is ingested.
- `-5` when checking the dashboard three or more times within a five-minute window (tracked in Redis).

## Slang Intensity and Lexicon

All cactus speech, status labels, achievement names, and notifications come from `lexicon/lexicon.json`, served at `GET /v1/lexicon`.

- Intensity levels: `normal`, `cooked`, `fully_brainrot`.
- An `"Explain this, I'm old"` toggle on both the home speech bubble and chat messages rewrites lines into plain English.
- AI chat prompts inject live user stats (`mood`, `doomMinutesToday`, `dailyBudgetMinutes`, `scrollMetersToday`, `streakDays`, `auraBalance`), limit replies to at most 3 slang terms, never explain the slang inside the reply, and avoid emoji spam.

## Privacy Guarantees

- Spineless stores only app or domain identifiers, timestamps, session durations, and scroll distance in meters.
- Spineless never captures or transmits page content, URLs, search queries, messages, or screenshots outside explicit iOS Screen Time image uploads.
- Users control which apps and domains count toward their doom budget in onboarding and settings.
