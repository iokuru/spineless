# Spineless

A playful pixel-art desert cactus companion that turns daily screen time and doomscroll distance into live retro game feedback.

Try the live web app at **[spineless-eight.vercel.app](https://spineless-eight.vercel.app/)**.

![Spineless Home Locked In](docs/screenshots/home-locked-in.png)

## Why Spineless

Most screen-time tools bury daily usage in static charts that are easy to ignore. Spineless puts a living desert cactus right in your corner so every healthy focus streak and late-night feed binge changes the world around it. Stay inside your daily budget and your cactus grooves under bright desert skies. Burn through two hours of vertical video and the sky darkens, your cactus sweats in spirals, the nocturnal owl arrives after midnight, and your HP-style Aura Bar drops in real time.

## Highlights

- **Four Live Cactus Moods**: Transitions between `Locked In`, `Mid`, `Cooked`, and `Terminally Online` based on your daily doom budget, single-session length, and late-night activity (`02:00` to `05:00`).
- **Dynamic Day/Night & Yearlong Seasonal World**: Automatically shifts skies between `Morning`, `Day`, `Dusk`, and `Night` (crescent moon and flying owl appear strictly at night), while following the calendar year across `Winter` (Dec-Jan), `Spring` (Feb-Apr), `Summer` (May-Jun), `Monsoon` (Jul-Sep), and `Festive` (Oct-Nov) scenes with season-matched gear.
- **Interactive 2D Museum & Wardrobe**: Walk around a tile-based pixel gallery with WASD, arrow keys, or clicks to inspect achievements and equip 9 pixel accessories including `Desert Cowboy Hat`, `Straw Sun Hat`, `Cozy Knit Beanie`, `Festive Gold Crown`, `Monsoon Umbrella`, `Bloom Crown`, `Winter Santa Hat`, `Wired Earbuds`, and `Forty Ounce Tumbler Pot`.
- **Cross-Platform Telemetry**:
  - **Chrome Extension (MV3)** tracking scroll distance in meters and active feed duration across Instagram, YouTube, Reddit, Discord, Snapchat, and X.
  - **Android App (Compose + Room + WorkManager + Glance)** syncing app usage via `UsageStatsManager` with offline queueing and a home-screen widget.
  - **Screen Time Screenshot Parser** in the web client for importing mobile durations without installing a phone tracker.
- **Arcade Odometer, Thermal Receipts & AI Chat**: Mechanical scroll-distance counter, append-only PostgreSQL aura ledger, printable serrated thermal-paper weekly summaries, and streaming SSE Gemini chat with configurable tone and a plain-English toggle.
- **Quick-Start Guide & Custom Pixel Cursor**: Built-in `? Guide` modal alongside the login onboarding overview so new users can inspect every tab and start tracking in seconds.

## Screenshots

| Terminally Online State | Weekly Thermal Receipt |
| --- | --- |
| ![Terminally Online](docs/screenshots/home-doom.png) | ![Weekly Receipt](docs/screenshots/receipts.png) |

| Cactus Chat | Friends & Aura Rankings |
| --- | --- |
| ![Cactus Chat](docs/screenshots/chat.png) | ![Leaderboard](docs/screenshots/leaderboard.png) |

## Zero-Config Demo Mode

Spineless works out of the box with zero setup:

- **Full Stack (`docker compose up --build`)**: Seeds `@cactus_enjoyer`, seven days of multi-platform usage history, friends, aura ledger entries, unlocked hats and umbrella gear, chat threads, and weekly receipts with zero external keys needed. When `GEMINI_API_KEY` is unset, chat streaming, receipts, and screenshot imports run deterministically from `lexicon/lexicon.json`.
- **Browser Preview (`spineless-eight.vercel.app`)**: When no API server is attached (`VITE_STATIC_DEMO=true` or offline fallback), the React app runs an interactive `localStorage` simulation preserving full state across sessions.

## System Architecture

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
| AI | Google GenAI Go SDK (`gemini-2.5-flash`) with deterministic lexicon fallbacks |
| Web | React 19, TypeScript, Vite, TanStack Query, Tailwind CSS, Framer Motion, Vitest, Playwright |
| Extension | TypeScript, Chrome Manifest V3, Vite, Vitest |
| Android | Kotlin, Jetpack Compose, Hilt, Room, WorkManager, UsageStatsManager, Jetpack Glance, DataStore |
| Design | Style Dictionary (`design/tokens.json` -> CSS + `Color.kt`), `pngjs` pixel sprite generator |

## Design & Sprite Pipeline

All colors, typography, and pixel assets generate deterministically from [`design/tokens.json`](design/tokens.json) and [`design/generate-sprites.mjs`](design/generate-sprites.mjs). A compact 16-color desert palette, `2px` ink outlines, Bayer 4x4 ordered dithering, and shared PNG sprite sheets keep the Web Canvas (`image-rendering: pixelated`) and Android Jetpack Compose (`FilterQuality.None`) pixel-identical across every screen.

## Privacy First

Spineless records only user-selected app package names or domains, timestamps, session durations, and aggregate scroll meters. Page contents, feed posts, messages, and private browsing URLs are never inspected or stored.

## Getting Started

Run PostgreSQL, Redis, migrations, Go API, and the web client together:

```bash
docker compose up --build
```

Open [http://localhost:5173](http://localhost:5173) and choose **Enter Demo Mode** or click **? Guide** for a walkthrough.

Run each workspace independently for development:

```bash
cd design && npm install && npm run build && npm test
cd api && go vet ./... && go test -race ./...
cd web && npm install && npm run lint && npm run build && npm test && npm run test:e2e
cd extension && npm install && npm run lint && npm run build && npm test
cd android && ./gradlew ktlintCheck detekt lint testDebugUnitTest assembleDebug
```

## Documentation

- [Product Rules](docs/product-rules.md)
- [Architecture](docs/architecture.md)
- [Design System](docs/design-system.md)

## License & Copyright

Copyright (c) 2026 Krishna Katiyar. All Rights Reserved.

See [LICENSE](LICENSE) for full terms. No part of this codebase, artwork, sprite sheet set, or copy may be copied, redistributed, or used to build derivative works without explicit written permission from the author.

Keep your focus, protect your Aura Bar, and keep the cactus locked in.
