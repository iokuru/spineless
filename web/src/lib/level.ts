interface LevelInfo {
  level: number;
  title: string;
  xpInLevel: number;
  xpPerLevel: number;
  totalXp: number;
}

const RANK_TITLES = [
  'Spine Sprout',
  'Cactus Rookie',
  'Prickly Guard',
  'Desert Monk',
  'Aura Warden',
  'Sun Sovereign'
];

export function computeLevelInfo(auraBalance: number, streakDays: number): LevelInfo {
  const safeAura = Math.max(0, auraBalance);
  const safeStreak = Math.max(0, streakDays);
  const xpPerLevel = 250;
  const totalXp = safeAura + safeStreak * 25;
  const level = 1 + Math.floor(totalXp / xpPerLevel);
  const xpInLevel = totalXp % xpPerLevel;
  const titleIdx = Math.min(RANK_TITLES.length - 1, level - 1);
  return {
    level,
    title: RANK_TITLES[titleIdx] ?? 'Spine Sprout',
    xpInLevel,
    xpPerLevel,
    totalXp
  };
}
