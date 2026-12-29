import type { PlanTier, Rank, RunMode, RunTelemetry, StageOutcome } from './types';
import { CAMPAIGN_STAGE_COUNT, DAILY_STAGE_COUNT } from './prng';

/** 96 DPI ≈ 37.8 px/cm, so 3780 px ≈ 1 metre. */
export const PIXELS_PER_METRE = 3780;
export const HINT_PENALTY_MS = 10_000;

export const PLAN_TIERS: readonly PlanTier[] = [
  { name: 'Pro', price: 999 },
  { name: 'Enterprise', price: 4999 },
  { name: 'Enterprise Ultra AI+', price: 19999 },
  { name: 'Board Member Tier', price: 49999 },
];

export function pixelsToMetres(px: number): number {
  return Math.max(0, px) / PIXELS_PER_METRE;
}

export function formatMetres(metres: number): string {
  return `${metres.toFixed(1)} m`;
}

/** Formats milliseconds as MM:SS.cc */
export function formatTime(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const centiseconds = Math.floor((safe % 1000) / 10);
  const totalSeconds = Math.floor(safe / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centiseconds).padStart(2, '0')}`;
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function getPlanTier(accidentalUpgrades: number): PlanTier {
  const index = Math.min(Math.max(0, accidentalUpgrades), PLAN_TIERS.length - 1);
  return PLAN_TIERS[index] ?? PLAN_TIERS[0]!;
}

export function computeFinalScore(elapsedMs: number, hintsUsed: number): number {
  return Math.max(0, elapsedMs) + Math.max(0, hintsUsed) * HINT_PENALTY_MS;
}

const CAMPAIGN_THRESHOLDS = {
  sPlus: 75_000,
  s: 110_000,
  a: 160_000,
  b: 240_000,
};

/**
 * Rank tiers from SPEC section 5. Daily Gauntlet runs contain five of CAMPAIGN_STAGE_COUNT
 * stages, so their thresholds scale proportionally to keep the tiers equally demanding.
 */
export function calculateRank(
  finalScoreMs: number,
  accidentalUpgrades: number,
  mode: RunMode = 'campaign',
): Rank {
  const scale = mode === 'daily' ? DAILY_STAGE_COUNT / CAMPAIGN_STAGE_COUNT : 1;
  if (finalScoreMs < CAMPAIGN_THRESHOLDS.sPlus * scale && accidentalUpgrades === 0) {
    return { tier: 'S+', label: 'S+ — Certified Dark-Pattern Immune' };
  }
  if (finalScoreMs < CAMPAIGN_THRESHOLDS.s * scale) {
    return { tier: 'S', label: 'S — Ruthless Unsubscriber' };
  }
  if (finalScoreMs < CAMPAIGN_THRESHOLDS.a * scale) {
    return { tier: 'A', label: 'A — Mildly Gaslit Survivor' };
  }
  if (finalScoreMs < CAMPAIGN_THRESHOLDS.b * scale) {
    return { tier: 'B', label: "B — Retention Team's Favourite" };
  }
  return { tier: 'C', label: 'C — Still Paying ₹999 In Spirit' };
}

export const OUTCOME_EMOJI: Record<StageOutcome, string> = {
  clean: '🟩',
  baited: '🟨',
  hint_used: '💡',
  secret_skip: '⚡',
};

export function outcomeGrid(outcomes: readonly StageOutcome[]): string {
  return outcomes.map((outcome) => OUTCOME_EMOJI[outcome]).join('');
}

export function buildShareText(telemetry: RunTelemetry): string {
  const rank = calculateRank(telemetry.finalScoreMs, telemetry.accidentalUpgrades, telemetry.mode);
  const modeLabel = telemetry.mode === 'daily' ? ` (Daily ${telemetry.date})` : '';
  return [
    `🧾 Please Stay — CloudSynergy Pro Cancelled!${modeLabel}`,
    `⏱️ Time: ${formatTime(telemetry.finalScoreMs)} | Rank: ${rank.tier}`,
    outcomeGrid(telemetry.stageOutcomes),
    `💸 Accidental upgrades: ${telemetry.accidentalUpgrades} | 🖱️ Cursor travelled: ${formatMetres(telemetry.mouseDistanceMetres).replace(' m', 'm')}`,
    'Can you cancel faster?',
  ].join('\n');
}

export function resolveOutcome(flags: {
  usedSecretSkip: boolean;
  hintUsed: boolean;
  baited: boolean;
}): StageOutcome {
  if (flags.usedSecretSkip) return 'secret_skip';
  if (flags.hintUsed) return 'hint_used';
  if (flags.baited) return 'baited';
  return 'clean';
}

export function createTelemetry(partial: Omit<RunTelemetry, 'mouseDistanceMetres' | 'hintPenaltyMs' | 'finalScoreMs'>): RunTelemetry {
  return {
    ...partial,
    mouseDistanceMetres: pixelsToMetres(partial.mouseDistancePx),
    hintPenaltyMs: partial.hintsUsed * HINT_PENALTY_MS,
    finalScoreMs: computeFinalScore(partial.elapsedMs, partial.hintsUsed),
  };
}

/* ---------- Personal bests ---------- */

export interface PersonalBest {
  finalScoreMs: number;
  rank: string;
  achievedAt: string;
}

const PB_PREFIX = 'please-stay:pb:';

export function personalBestKey(mode: RunMode, date?: string): string {
  return mode === 'daily' ? `${PB_PREFIX}daily:${date ?? ''}` : `${PB_PREFIX}campaign`;
}

export function loadPersonalBest(mode: RunMode, date?: string): PersonalBest | null {
  try {
    const raw = window.localStorage.getItem(personalBestKey(mode, date));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersonalBest>;
    if (typeof parsed.finalScoreMs !== 'number') return null;
    return {
      finalScoreMs: parsed.finalScoreMs,
      rank: typeof parsed.rank === 'string' ? parsed.rank : '',
      achievedAt: typeof parsed.achievedAt === 'string' ? parsed.achievedAt : '',
    };
  } catch {
    return null;
  }
}

/** Saves the result if it beats the stored best. Returns true when a new best was set. */
export function savePersonalBest(telemetry: RunTelemetry): boolean {
  const key = personalBestKey(telemetry.mode, telemetry.mode === 'daily' ? telemetry.date : undefined);
  const previous = loadPersonalBest(telemetry.mode, telemetry.mode === 'daily' ? telemetry.date : undefined);
  if (previous && previous.finalScoreMs <= telemetry.finalScoreMs) return false;
  const rank = calculateRank(telemetry.finalScoreMs, telemetry.accidentalUpgrades, telemetry.mode);
  try {
    const best: PersonalBest = {
      finalScoreMs: telemetry.finalScoreMs,
      rank: rank.tier,
      achievedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(key, JSON.stringify(best));
    return true;
  } catch {
    return false;
  }
}
