import type { DailyConfig, DailyModifier } from './types';

/** Mulberry32: small, fast, deterministic 32-bit PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32-bit hash used to turn a YYYY-MM-DD string into a numeric seed. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function seedFromDate(dateString: string): number {
  return hashString(`please-stay:${dateString}`);
}

/** Local calendar date formatted as YYYY-MM-DD. */
export function localDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const DAILY_MODIFIERS: readonly DailyModifier[] = [
  'double_drift',
  'aggressive_popups',
  'tiny_targets',
];

export const DAILY_MODIFIER_LABELS: Record<DailyModifier, string> = {
  double_drift: 'Double-Speed Drift',
  aggressive_popups: 'Aggressive Popups',
  tiny_targets: 'Tiny Cancel Buttons',
};

export const DAILY_MODIFIER_DESCRIPTIONS: Record<DailyModifier, string> = {
  double_drift: 'Stronger canvas forces and faster scrollback.',
  aggressive_popups: 'Extra dismissible “WAIT! 5% OFF!” popups during stages.',
  tiny_targets: 'Cancel targets are 15% smaller.',
};

export const DAILY_STAGE_COUNT = 5;
export const CAMPAIGN_STAGE_COUNT = 14;

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = copy[i] as T;
    copy[i] = copy[j] as T;
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Deterministically picks 5 stages from the full campaign pool plus one modifier.
 * The boss stage (14) is always placed last so every daily run ends with the tear.
 * Selected stages otherwise keep campaign order for a coherent difficulty curve.
 */
export function getDailyConfig(dateString: string = localDateString()): DailyConfig {
  const seed = seedFromDate(dateString);
  const random = mulberry32(seed);
  const pool = Array.from({ length: CAMPAIGN_STAGE_COUNT - 1 }, (_, i) => i + 1);
  const picked = shuffle(pool, random)
    .slice(0, DAILY_STAGE_COUNT - 1)
    .sort((a, b) => a - b);
  const modifierIndex = Math.floor(random() * DAILY_MODIFIERS.length);
  const modifier = DAILY_MODIFIERS[modifierIndex] ?? 'double_drift';
  return {
    date: dateString,
    seed,
    stageIds: [...picked, CAMPAIGN_STAGE_COUNT],
    modifier,
  };
}
