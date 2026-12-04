import { describe, expect, it } from 'vitest';
import { buildUsageEvent, matchDoomDomain, pixelsToMeters } from './tracker';

describe('extension scroll tracker', () => {
  it('converts scroll pixels to meters', () => {
    expect(pixelsToMeters(0)).toBe(0);
    expect(pixelsToMeters(-50)).toBe(0);
    expect(pixelsToMeters(9600)).toBeCloseTo(2.54, 2);
  });

  it('matches doom domains including subdomains and www', () => {
    const domains = ['tiktok.com', 'youtube.com'];
    expect(matchDoomDomain('www.tiktok.com', domains)).toBe('tiktok.com');
    expect(matchDoomDomain('m.youtube.com', domains)).toBe('youtube.com');
    expect(matchDoomDomain('github.com', domains)).toBeNull();
  });

  it('builds valid usage events for extension source', () => {
    const ev = buildUsageEvent('www.tiktok.com', 1000, 61000, 14.2);
    expect(ev.source).toBe('extension');
    expect(ev.appOrDomain).toBe('tiktok.com');
    expect(ev.durationSeconds).toBe(60);
    expect(ev.scrollMeters).toBe(14.2);
    expect(ev.clientEventId.startsWith('ext-')).toBe(true);
  });
});
