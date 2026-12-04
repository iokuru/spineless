# Spineless

A satirical pixel-art cactus that tracks how much you doomscroll.

![Spineless Home Locked In](docs/screenshots/home-locked-in.png)

## The Story

Screen time trackers usually hide behind polite pastel pie charts you ignore after two days. Spineless replaces polite charts with a potted desert cactus that holds you accountable in real time. Stay under your daily doom budget and it wears sunglasses in a cowboy hat. Burn two hours on vertical video and it sweats with spiral eyes. Scroll past 2 AM and a nocturnal desert owl joins a floating skull over your pot while your fighting-game Aura Bar takes visible damage.

## Features

- **Four Reactive Moods**: `Locked In`, `Mid`, `Cooked`, and `Terminally Online`, driven by your daily budget, single-session length, and local-time late-night windows (`02:00` to `05:00`).
- **Real Telemetry Sources**: Chrome Manifest V3 extension measuring scroll distance in meters and domain time, Android app using `UsageStatsManager` with Room offline queueing and WorkManager sync, plus iOS Screen Time screenshot upload parsing.
- **Arcade Scroll Odometer & Aura Bar**: Mechanical meter counter and segmented HP-style aura meter backed by an append-only PostgreSQL ledger.
- **Weekly Thermal Receipts**: Background River jobs compile top offenders, peak scrolling hours, and roast verdicts rendered on serrated thermal-printer paper.
- **Context-Aware Cactus Chat**: Streaming SSE chat via Gemini with live screen-time stats, configurable slang intensity (`Normal`, `Cooked`, `Fully Brainrot`), and an `"Explain this, I'm old"` plain-English toggle.
- **Museum, Cosmetics, and Friends**: Unlock achievements and pixel accessories (`cowboy_hat`, `earbuds`, `flower_crown`, `tumbler_pot`), compare Aura Rankings on a Redis-backed leaderboard, and send friend emotes (`water`, `bonk`, `grass`, `skull`).
- **Android Home-Screen Widget**: Jetpack Glance widget displaying live mood, daily minutes, and aura balance.

## Screenshots

| Terminally Online State | Weekly Thermal Receipt |
| --- | --- |
| ![Terminally Online](docs/screenshots/home-doom.png) | ![Weekly Receipt](docs/screenshots/receipts.png) |

| Cactus Chat | Friends & Aura Rankings |
| --- | --- |
| ![Cactus Chat](docs/screenshots/chat.png) | ![Leaderboard](docs/screenshots/leaderboard.png) |

## Demo Mode

Spineless ships with a zero-configuration demo mode:

- **Full Stack (`docker compose up`)**: Seeds a demo account (`@cactus_enjoyer`), seven days of usage history, three friends, aura ledger entries, unlocked cosmetics, chat messages, and a weekly receipt with zero API keys required. When `GEMINI_API_KEY` is unset, chat streaming, receipts generation, and screenshot parsing run deterministically from `lexicon/lexicon.json`.
- **Static Web Demo**: When deployed without a backend (`VITE_STATIC_DEMO=true` or when the API is unreachable), the web client runs against an interactive `localStorage` demo adapter.

## Architecture

```mermaid
flowchart LR
  EXT["Chrome Extension (MV3)"] -->|POST /v1/usage/events| API["Go API (chi + oapi-codegen)"]
  AND["Android App (Compose + Room)"] -->|WorkManager Sync| API
  WEB["Web App (React + Vite)"] -->|REST + SSE| API
  API --> PG[("PostgreSQL 16 (Partitioned Events + River)")]
  API --> RD[("Redis 7 (Leaderboard + Rate Limit)")]
  API -->|Optional| GEM["Gemini SDK (Chat, Receipts, Vision)"]
  SPEC["api/openapi.yaml"] -.->|Codegen| API
  SPEC -.->|Codegen| WEB
  SPEC -.->|Codegen| EXT
  SPEC -.->|Codegen| AND
```

## Tech Stack

| Layer | Technologies |
| --- | --- |
| API | Go, chi, pgx, sqlc, goose, River, Redis, slog, Sentry, OpenTelemetry |
| Contract | OpenAPI 3.0.3 (`oapi-codegen`, `openapi-typescript`, `openapi-generator`) |
| Database | PostgreSQL 16 (monthly range-partitioned `usage_events`, append-only `aura_ledger`) |
| AI | Google GenAI Go SDK (`gemini-2.5-flash`) with scripted lexicon fallbacks |
| Web | React, TypeScript, Vite, TanStack Query, Tailwind CSS, Framer Motion, Vitest, Playwright |
| Extension | TypeScript, Chrome Manifest V3, Vite |
| Android | Kotlin, Jetpack Compose, Hilt, Room, WorkManager, UsageStatsManager, Jetpack Glance, DataStore |
| Design | Style Dictionary (`design/tokens.json` -> CSS + `Color.kt`), `pngjs` pixel sprite generator |

## Design System

All colors and typography originate from [`design/tokens.json`](design/tokens.json). A 16-color desert-and-neon palette, `2px` ink borders, `2px` press bevel buttons, Bayer 4x4 ordered dithering, and `32x32` programmatic pixel sprite sheets keep Web (`image-rendering: pixelated`) and Android (`FilterQuality.None` on `Canvas`) consistent.

## Privacy

Spineless stores only app package names or domains, timestamps, session durations, and scroll distance in meters. It never inspects, captures, or stores page content, URLs, messages, or feed items. You select which apps and domains count as doom scrolling during onboarding and in settings.

## Getting Started

Start the database, Redis, Go API, and web client with one command:

```bash
docker compose up --build
```

Then open [http://localhost:5173](http://localhost:5173) and click **Enter Demo Mode**.

To develop components individually:

```bash
cd design && npm install && npm run build && npm test
cd api && go test -race ./...
cd web && npm install && npm run lint && npm test
cd extension && npm install && npm run lint && npm test
cd android && ./gradlew ktlintCheck detekt lint testDebugUnitTest assembleDebug
```

## Documentation

- [Product Rules](docs/product-rules.md)
- [Architecture](docs/architecture.md)
- [Design System](docs/design-system.md)
