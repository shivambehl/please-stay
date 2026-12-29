import { beforeEach, describe, expect, it, vi } from 'vitest';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => [...store.keys()][index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}
import {
  HINT_PENALTY_MS,
  PIXELS_PER_METRE,
  buildShareText,
  calculateRank,
  computeFinalScore,
  createTelemetry,
  formatMetres,
  formatTime,
  getPlanTier,
  loadPersonalBest,
  outcomeGrid,
  personalBestKey,
  pixelsToMetres,
  resolveOutcome,
  savePersonalBest,
} from './telemetry';
import type { RunTelemetry, StageOutcome } from './types';

function telemetry(overrides: Partial<RunTelemetry> = {}): RunTelemetry {
  return createTelemetry({
    mode: 'campaign',
    date: '2026-12-22',
    dailyModifier: null,
    elapsedMs: 60_000,
    stageSplitsMs: Array.from({ length: 14 }, () => 5_000),
    stageOutcomes: Array.from({ length: 14 }, () => 'clean' as StageOutcome),
    accidentalUpgrades: 0,
    guiltPopupsDismissed: 1,
    mouseDistancePx: PIXELS_PER_METRE * 1.25,
    hintsUsed: 0,
    totalStages: 14,
    ...overrides,
  });
}

describe('telemetry formatting', () => {
  it('formats time as MM:SS.cc', () => {
    expect(formatTime(0)).toBe('00:00.00');
    expect(formatTime(36_845)).toBe('00:36.84');
    expect(formatTime(65_000)).toBe('01:05.00');
    expect(formatTime(125_999)).toBe('02:05.99');
    expect(formatTime(-50)).toBe('00:00.00');
  });

  it('converts pointer pixels to metres using 3780 px per metre', () => {
    expect(PIXELS_PER_METRE).toBe(3780);
    expect(pixelsToMetres(3780)).toBe(1);
    expect(pixelsToMetres(-10)).toBe(0);
    expect(formatMetres(pixelsToMetres(1890))).toBe('0.5 m');
    expect(telemetry().mouseDistanceMetres).toBeCloseTo(1.25, 10);
  });

  it('escalates the plan tier with accidental upgrades', () => {
    expect(getPlanTier(0)).toEqual({ name: 'Pro', price: 999 });
    expect(getPlanTier(1)).toEqual({ name: 'Enterprise', price: 4999 });
    expect(getPlanTier(2)).toEqual({ name: 'Enterprise Ultra AI+', price: 19999 });
    expect(getPlanTier(3)).toEqual({ name: 'Board Member Tier', price: 49999 });
    expect(getPlanTier(9).price).toBe(49999);
  });

  it('builds spoiler-free share text with the outcome grid', () => {
    const run = telemetry({
      stageOutcomes: ['secret_skip', 'clean', 'baited', 'hint_used'],
      totalStages: 4,
    });
    const text = buildShareText(run);
    expect(outcomeGrid(run.stageOutcomes)).toBe('⚡🟩🟨💡');
    expect(text).toContain('Please Stay — CloudSynergy Pro Cancelled!');
    expect(text).toContain('Time: 01:00.00 | Rank: S+');
    expect(text).toContain('⚡🟩🟨💡');
    expect(text).toContain('Cursor travelled: 1.3m');
  });
});

describe('hint penalties', () => {
  it('adds 10 seconds per hint to the final score', () => {
    expect(HINT_PENALTY_MS).toBe(10_000);
    expect(computeFinalScore(30_000, 0)).toBe(30_000);
    expect(computeFinalScore(30_000, 2)).toBe(50_000);
    const run = telemetry({ elapsedMs: 50_000, hintsUsed: 2 });
    expect(run.hintPenaltyMs).toBe(20_000);
    expect(run.finalScoreMs).toBe(70_000);
  });

  it('lets hint penalties push a run into a lower rank', () => {
    expect(calculateRank(computeFinalScore(60_000, 0), 0).tier).toBe('S+');
    expect(calculateRank(computeFinalScore(65_000, 1), 0).tier).toBe('S');
  });
});

describe('rank tier cutoffs', () => {
  it('applies the campaign thresholds', () => {
    expect(calculateRank(74_999, 0).tier).toBe('S+');
    expect(calculateRank(74_999, 0).label).toBe('S+ — Certified Dark-Pattern Immune');
    expect(calculateRank(74_999, 1).tier).toBe('S');
    expect(calculateRank(75_000, 0).tier).toBe('S');
    expect(calculateRank(109_999, 0).label).toBe('S — Ruthless Unsubscriber');
    expect(calculateRank(110_000, 0).tier).toBe('A');
    expect(calculateRank(159_999, 0).label).toBe('A — Mildly Gaslit Survivor');
    expect(calculateRank(160_000, 0).tier).toBe('B');
    expect(calculateRank(239_999, 0).label).toBe("B — Retention Team's Favourite");
    expect(calculateRank(240_000, 0).tier).toBe('C');
    expect(calculateRank(500_000, 0).label).toBe('C — Still Paying ₹999 In Spirit');
  });

  it('scales daily thresholds by 5/14', () => {
    const scale = 5 / 14;
    expect(calculateRank(75_000 * scale - 1, 0, 'daily').tier).toBe('S+');
    expect(calculateRank(75_000 * scale, 0, 'daily').tier).toBe('S');
    expect(calculateRank(110_000 * scale, 0, 'daily').tier).toBe('A');
    expect(calculateRank(160_000 * scale, 0, 'daily').tier).toBe('B');
    expect(calculateRank(240_000 * scale, 0, 'daily').tier).toBe('C');
  });
});

describe('stage outcomes', () => {
  it('prioritises secret skips, then hints, then bait', () => {
    expect(resolveOutcome({ usedSecretSkip: true, hintUsed: true, baited: true })).toBe('secret_skip');
    expect(resolveOutcome({ usedSecretSkip: false, hintUsed: true, baited: true })).toBe('hint_used');
    expect(resolveOutcome({ usedSecretSkip: false, hintUsed: false, baited: true })).toBe('baited');
    expect(resolveOutcome({ usedSecretSkip: false, hintUsed: false, baited: false })).toBe('clean');
  });
});

describe('personal bests', () => {
  beforeEach(() => {
    // Node 25 exposes a partial global localStorage, so install an in-memory Storage for isolation.
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    Object.defineProperty(window, 'localStorage', { value: storage, configurable: true });
  });

  it('stores campaign and daily bests under separate keys and only keeps faster runs', () => {
    expect(personalBestKey('campaign')).toBe('please-stay:pb:campaign');
    expect(personalBestKey('daily', '2026-12-22')).toBe('please-stay:pb:daily:2026-12-22');

    expect(savePersonalBest(telemetry({ elapsedMs: 80_000 }))).toBe(true);
    expect(savePersonalBest(telemetry({ elapsedMs: 90_000 }))).toBe(false);
    expect(savePersonalBest(telemetry({ elapsedMs: 70_000 }))).toBe(true);
    expect(loadPersonalBest('campaign')?.finalScoreMs).toBe(70_000);

    const daily = telemetry({ mode: 'daily', dailyModifier: 'tiny_targets', elapsedMs: 20_000, totalStages: 5 });
    expect(savePersonalBest(daily)).toBe(true);
    expect(loadPersonalBest('daily', '2026-12-22')?.finalScoreMs).toBe(20_000);
    expect(loadPersonalBest('daily', '2026-12-23')).toBeNull();
  });
});
