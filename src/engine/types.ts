import type React from 'react';

export type DailyModifier = 'double_drift' | 'aggressive_popups' | 'tiny_targets';
export type StageOutcome = 'clean' | 'baited' | 'hint_used' | 'secret_skip';
export type TrapType = 'upgrade' | 'guilt_popup' | 'reset';
export type RunMode = 'campaign' | 'daily';

export interface StageProps {
  stageNumber: number;
  totalStages: number;
  dailyModifier: DailyModifier | null;
  onComplete: (result: { usedSecretSkip?: boolean }) => void;
  onTrapTriggered: (trapType: 'upgrade' | 'guilt_popup' | 'reset') => void;
  onMascotSpeak: (line: string) => void;
}

export interface StageMeta {
  id: number;
  key: string;
  title: string;
  goal: string;
  hint: string;
  component: React.ComponentType<StageProps>;
}

export interface DailyConfig {
  date: string;
  seed: number;
  stageIds: number[];
  modifier: DailyModifier;
}

export interface RunTelemetry {
  mode: RunMode;
  date: string;
  dailyModifier: DailyModifier | null;
  elapsedMs: number;
  stageSplitsMs: number[];
  /** Stage id for each split, in the order the stages were played. */
  stageIds?: number[];
  stageOutcomes: StageOutcome[];
  accidentalUpgrades: number;
  guiltPopupsDismissed: number;
  mouseDistancePx: number;
  mouseDistanceMetres: number;
  hintsUsed: number;
  hintPenaltyMs: number;
  finalScoreMs: number;
  totalStages: number;
}

export interface Rank {
  tier: 'S+' | 'S' | 'A' | 'B' | 'C';
  label: string;
}

export interface PlanTier {
  name: string;
  price: number;
}
