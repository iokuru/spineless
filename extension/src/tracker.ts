import type { components } from './api/schema';

export type UsageEventInput = components['schemas']['UsageEventInput'];
export type IngestUsageResponse = components['schemas']['IngestUsageResponse'];
export type AuthResponse = components['schemas']['AuthResponse'];
export type StatusSnapshot = components['schemas']['StatusSnapshot'];

const METERS_PER_CSS_PIXEL = 0.0254 / 96;

export function pixelsToMeters(scrollPixels: number): number {
  if (!Number.isFinite(scrollPixels) || scrollPixels <= 0) return 0;
  return Number((scrollPixels * METERS_PER_CSS_PIXEL).toFixed(3));
}

function normalizeDomain(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/^www\./, '');
}

export function matchDoomDomain(hostname: string, doomDomains: string[]): string | null {
  const normHost = normalizeDomain(hostname);
  for (const raw of doomDomains) {
    const d = normalizeDomain(raw);
    if (d && (normHost === d || normHost.endsWith(`.${d}`))) {
      return d;
    }
  }
  return null;
}

export function buildUsageEvent(
  domain: string,
  startedAtMs: number,
  endedAtMs: number,
  scrollMeters: number
): UsageEventInput {
  const durationSeconds = Math.max(1, Math.round((endedAtMs - startedAtMs) / 1000));
  return {
    clientEventId: `ext-${crypto.randomUUID()}`,
    source: 'extension',
    appOrDomain: normalizeDomain(domain),
    startedAt: new Date(startedAtMs).toISOString(),
    endedAt: new Date(Math.max(startedAtMs + 1000, endedAtMs)).toISOString(),
    durationSeconds,
    scrollMeters: Number(Math.max(0, scrollMeters).toFixed(3))
  };
}
