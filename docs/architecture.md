# Architecture

## Contract-First OpenAPI Pipeline

`api/openapi.yaml` defines every HTTP endpoint, request body, response payload, and enum. Code generators produce all language bindings from that single file:

- Go server stubs and models (`oapi-codegen` -> `api/internal/api/gen/openapi.gen.go`)
- Web TypeScript types (`openapi-typescript` -> `web/src/api/schema.ts`)
- Chrome extension TypeScript types (`openapi-typescript` -> `extension/src/api/schema.ts`)
- Android Kotlin OkHttp + Gson client (`org.openapi.generator` -> `android/app/build/generated/openapi`)

## Backend Services (`api/`)

- HTTP server: `chi` router with JWT auth middleware (`HS256`, 15-minute access tokens, 30-day SHA-256 hashed refresh tokens in `sessions`).
- Google Sign-In: ID tokens verified server-side via `google.golang.org/api/idtoken`.
- Database: PostgreSQL 16 via `pgx` and `sqlc`, migrated with embedded `goose` SQL files.
- Partitioning: `usage_events` is range-partitioned by month on `started_at` with monthly partitions plus a default partition, deduplicated by `(user_id, client_event_id)`.
- Background jobs: River (`riverqueue/river`) runs weekly Receipts generation workers inside Postgres.
- Caching and social: Redis stores Aura Rankings sorted sets and dashboard check rate-limit windows.
- AI and fallbacks: Official `google.golang.org/genai` SDK streams SSE chat replies, generates weekly Receipt roasts, and parses uploaded Screen Time screenshots. With `GEMINI_API_KEY` unset, all three paths fall back to scripted `lexicon.json` logic.
- Observability: structured `slog` JSON logs, optional Sentry error reporting (`SENTRY_DSN`), and optional OpenTelemetry HTTP tracing (`OTEL_EXPORTER_OTLP_ENDPOINT`).

## Clients

- Web (`web/`): React, TypeScript, Vite, Tailwind CSS, TanStack Query, Framer Motion, plus a stateful `localStorage` demo adapter when deployed statically with no backend.
- Chrome Extension (`extension/`): Manifest V3 service worker and passive scroll listener converting CSS pixels into meters and batching domain sessions to `POST /v1/usage/events`.
- Android (`android/`): Jetpack Compose, Hilt, Room offline event queue, WorkManager periodic sync, `UsageStatsManager` collector, Credential Manager Google Sign-In, DataStore, and Jetpack Glance home-screen widget.
