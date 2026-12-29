import { describe, expect, it } from 'vitest';
import { CAMPAIGN_STAGE_COUNT } from '../engine/prng';
import { STAGES, STAGE_INTROS, getStage } from './index';

describe('stage registry integrity', () => {
  it('contains exactly 14 stages with unique ids and keys', () => {
    expect(STAGES).toHaveLength(14);
    expect(CAMPAIGN_STAGE_COUNT).toBe(14);
    expect(STAGES.map((stage) => stage.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(new Set(STAGES.map((stage) => stage.id)).size).toBe(14);
    expect(new Set(STAGES.map((stage) => stage.key)).size).toBe(14);
    expect(new Set(STAGES.map((stage) => stage.title)).size).toBe(14);
  });

  it('gives every stage a valid hint', () => {
    for (const stage of STAGES) {
      expect(stage.hint.trim().length, `stage ${stage.id} hint`).toBeGreaterThan(15);
      expect(stage.hint.trim()).toMatch(/[.!]$/);
    }
  });

  it('gives every stage valid labels and a component', () => {
    for (const stage of STAGES) {
      expect(stage.title.trim().length, `stage ${stage.id} title`).toBeGreaterThan(3);
      expect(stage.goal).toBe('Cancel Subscription');
      expect(stage.key).toMatch(/^[a-z0-9-]+$/);
      expect(typeof stage.component).toBe('function');
      expect(STAGE_INTROS[stage.id]?.trim().length ?? 0).toBeGreaterThan(5);
      expect(getStage(stage.id)).toBe(stage);
    }
  });

  it('uses the stage titles from the specification', () => {
    const titles = STAGES.map((stage) => stage.title);
    expect(titles[0]).toBe('The Button Swap');
    expect(titles[1]).toBe('The Magnetic Evasion');
    expect(titles[2]).toBe('The Gaslighting Exit Survey');
    expect(titles[3]).toBe('The Fake Support Queue');
    expect(titles[4]).toBe('The Unhinged Phone Verification');
    expect(titles[5]).toBe('The Hostile Terms & Conditions');
    expect(titles[8]).toBe('The Upsell Gravity Drop');
    expect(titles[10]).toBe('The Final Guilt-Trip CAPTCHA');
    expect(titles[11]).toBe('The Guilt-Trip Pileup');
    expect(titles[12]).toBe('The Mandatory Exit Interview');
    expect(titles[13]).toBe('The Tear-Away Boss Fight');
  });

  it('rejects unknown stage ids', () => {
    expect(() => getStage(99)).toThrow(/Unknown stage id/);
  });
});
