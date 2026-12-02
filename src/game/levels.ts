/** XP-Kurve: Level n → n+1 braucht 60 + 30·(n−1) XP. */
export function xpForNextLevel(level: number): number {
  return 60 + 30 * (level - 1);
}

export interface LevelInfo {
  level: number;
  /** XP innerhalb des aktuellen Levels */
  xpInLevel: number;
  xpNeeded: number;
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  let rest = Math.max(0, xp);
  while (rest >= xpForNextLevel(level)) {
    rest -= xpForNextLevel(level);
    level++;
  }
  return { level, xpInLevel: rest, xpNeeded: xpForNextLevel(level) };
}
