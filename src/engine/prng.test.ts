import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_STAGE_COUNT,
  DAILY_MODIFIERS,
  DAILY_STAGE_COUNT,
  getDailyConfig,
  hashString,
  localDateString,
  mulberry32,
  seedFromDate,
} from './prng';

describe('Mulberry32 PRNG', () => {
  it('produces the same sequence for the same seed', () => {
    const a = mulberry32(123456789);
    const b = mulberry32(123456789);
    const seqA = Array.from({ length: 50 }, () => a());
    const seqB = Array.from({ length: 50 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it('returns floats in the range [0, 1)', () => {
    const next = mulberry32(seedFromDate('2026-12-22'));
    for (let i = 0; i < 1000; i += 1) {
      const value = next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('matches the reference Mulberry32 output', () => {
    const next = mulberry32(0);
    expect(next()).toBeCloseTo(0.26642920868471265, 12);
    expect(next()).toBeCloseTo(0.0003297457005828619, 12);
  });
});

describe('FNV-1a date hashing', () => {
  it('is stable and seeds from the please-stay prefix', () => {
    expect(hashString('')).toBe(0x811c9dc5);
    expect(seedFromDate('2026-12-22')).toBe(hashString('please-stay:2026-12-22'));
    expect(seedFromDate('2026-12-22')).toBe(seedFromDate('2026-12-22'));
    expect(seedFromDate('2026-12-22')).not.toBe(seedFromDate('2026-12-23'));
  });

  it('formats local dates as YYYY-MM-DD', () => {
    expect(localDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDateString(new Date(2026, 11, 22))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('Daily Gauntlet determinism', () => {
  it('returns an identical configuration for the same YYYY-MM-DD', () => {
    const first = getDailyConfig('2026-12-22');
    const second = getDailyConfig('2026-12-22');
    expect(second).toEqual(first);
    expect(first.date).toBe('2026-12-22');
  });

  it('selects 5 stages, keeps campaign order, and always ends with the boss stage', () => {
    for (let day = 1; day <= 28; day += 1) {
      const date = `2026-03-${String(day).padStart(2, '0')}`;
      const config = getDailyConfig(date);
      expect(config.stageIds).toHaveLength(DAILY_STAGE_COUNT);
      expect(new Set(config.stageIds).size).toBe(DAILY_STAGE_COUNT);
      expect(config.stageIds[config.stageIds.length - 1]).toBe(14);
      const leading = config.stageIds.slice(0, -1);
      expect([...leading].sort((a, b) => a - b)).toEqual(leading);
      leading.forEach((id) => {
        expect(id).toBeGreaterThanOrEqual(1);
        expect(id).toBeLessThanOrEqual(CAMPAIGN_STAGE_COUNT - 1);
      });
      expect(DAILY_MODIFIERS).toContain(config.modifier);
    }
  });

  it('varies the lineup across dates', () => {
    const signatures = new Set<string>();
    for (let day = 1; day <= 28; day += 1) {
      const config = getDailyConfig(`2026-06-${String(day).padStart(2, '0')}`);
      signatures.add(`${config.stageIds.join(',')}|${config.modifier}`);
    }
    expect(signatures.size).toBeGreaterThan(1);
  });
});
