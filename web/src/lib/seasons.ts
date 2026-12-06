import type { TimeOfDay } from '../api/types';

export type SeasonId = 'winter' | 'spring' | 'summer' | 'monsoon' | 'festive';

interface SeasonMeta {
  id: SeasonId;
  label: string;
  row: number;
  isNewYearWindow: boolean;
}

const SEASON_ORDER: SeasonId[] = ['winter', 'spring', 'summer', 'monsoon', 'festive'];

const SEASON_META: Record<SeasonId, Omit<SeasonMeta, 'isNewYearWindow'>> = {
  winter: { id: 'winter', label: 'Winter Snow', row: 0 },
  spring: { id: 'spring', label: 'Spring Bloom', row: 1 },
  summer: { id: 'summer', label: 'Summer Heat', row: 2 },
  monsoon: { id: 'monsoon', label: 'Monsoon Rain', row: 3 },
  festive: { id: 'festive', label: 'Festive Lights', row: 4 }
};

export function detectTimeOfDay(now: Date = new Date()): TimeOfDay {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

export function resolveSeasonSky(
  seasonId: SeasonId,
  actualTimeOfDay: TimeOfDay,
  owlVisible: boolean
): TimeOfDay {
  if (owlVisible) return 'night';
  if (seasonId === 'summer') return 'day';
  if (seasonId === 'spring') {
    return actualTimeOfDay === 'day' ? 'day' : 'morning';
  }
  if (seasonId === 'monsoon') return 'dusk';
  return actualTimeOfDay;
}

export function detectSeason(now: Date = new Date()): SeasonId {
  const m = now.getMonth() + 1;
  if (m === 12 || m === 1) return 'winter';
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 6) return 'summer';
  if (m >= 7 && m <= 9) return 'monsoon';
  return 'festive';
}

function periodicSeason(nowMs: number = Date.now(), stepMs: number = 12_000): SeasonId {
  const start = detectSeason(new Date(nowMs));
  const baseIdx = SEASON_ORDER.indexOf(start);
  const slot = Math.floor(nowMs / stepMs);
  return SEASON_ORDER[(baseIdx + slot) % SEASON_ORDER.length] ?? 'winter';
}

function isNewYearWindow(now: Date = new Date()): boolean {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return (m === 12 && d >= 20) || (m === 1 && d <= 5);
}

export function getSeasonMeta(override: SeasonId | 'auto' = 'auto', now: Date = new Date()): SeasonMeta {
  const id = override === 'auto' ? periodicSeason(now.getTime()) : override;
  return {
    ...SEASON_META[id],
    isNewYearWindow: id === 'winter' && isNewYearWindow(now)
  };
}
