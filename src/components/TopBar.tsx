import { Timer, Volume2, VolumeX } from 'lucide-react';
import { formatRupees, formatTime, getPlanTier } from '../engine/telemetry';
import type { RunMode } from '../engine/types';
import styles from './TopBar.module.css';

interface TopBarProps {
  elapsedMs: number;
  stageIndex: number;
  totalStages: number;
  accidentalUpgrades: number;
  muted: boolean;
  onToggleMute: () => void;
  mode: RunMode;
  timerRunning: boolean;
}

export default function TopBar({
  elapsedMs,
  stageIndex,
  totalStages,
  accidentalUpgrades,
  muted,
  onToggleMute,
  mode,
  timerRunning,
}: TopBarProps) {
  const plan = getPlanTier(accidentalUpgrades);
  const current = Math.min(stageIndex + 1, totalStages);

  return (
    <header className={styles.bar}>
      <div className={styles.title}>
        <span className={styles.titleMain}>CloudSynergy Pro — Account &amp; Billing</span>
        <span className={styles.titleSub}>
          {mode === 'daily' ? 'Daily Gauntlet · Cancellation request' : 'Manage your subscription · Cancellation request'}
        </span>
      </div>

      <div className={styles.timerBox} role="timer" aria-label={`Speedrun timer ${formatTime(elapsedMs)}`}>
        <Timer size={15} className={styles.timerIcon} aria-hidden="true" />
        <span className={styles.timer} style={{ opacity: timerRunning ? 1 : 0.75 }}>
          {formatTime(elapsedMs)}
        </span>
      </div>

      <div className={styles.progress} aria-label={`Stage ${current} of ${totalStages}`}>
        <div className={styles.progressLabel}>
          <span>Stage progress</span>
          <span className="tabular">
            {current}/{totalStages}
          </span>
        </div>
        <div className={styles.segments} aria-hidden="true">
          {Array.from({ length: totalStages }, (_, i) => (
            <span
              key={i}
              className={`${styles.segment} ${i < stageIndex ? styles.segmentDone : ''} ${i === stageIndex ? styles.segmentCurrent : ''}`}
            />
          ))}
        </div>
      </div>

      <span className={`${styles.badge} ${accidentalUpgrades > 0 ? styles.badgeUpgraded : ''}`}>
        {plan.name} · {formatRupees(plan.price)}/mo
      </span>

      <button
        type="button"
        className={styles.iconButton}
        onClick={onToggleMute}
        aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        aria-pressed={muted}
        title={muted ? 'Unmute sound' : 'Mute sound'}
      >
        {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
      </button>
    </header>
  );
}
