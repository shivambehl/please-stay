import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Copy, Download, RotateCcw, Trophy } from 'lucide-react';
import { mascots } from '../assets';
import type { RunTelemetry } from '../engine/types';
import { downloadReceipt, renderReceipt } from '../engine/receiptRenderer';
import { buildShareText, calculateRank, formatMetres, formatTime, loadPersonalBest } from '../engine/telemetry';
import { sound } from '../engine/sound';
import styles from './ReceiptModal.module.css';

interface ReceiptModalProps {
  telemetry: RunTelemetry;
  newBest: boolean;
  onReplay: () => void;
  onDaily: () => void;
  onHome: () => void;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function ReceiptModal({ telemetry, newBest, onReplay, onDaily, onHome }: ReceiptModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const dialogRef = useRef<HTMLDivElement>(null);
  const shareText = buildShareText(telemetry);
  const rank = calculateRank(telemetry.finalScoreMs, telemetry.accidentalUpgrades, telemetry.mode);
  const best = loadPersonalBest(telemetry.mode, telemetry.mode === 'daily' ? telemetry.date : undefined);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    sound.play('printer');
    void renderReceipt(canvas, telemetry).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [telemetry]);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    sound.play('click');
    await downloadReceipt(canvas, telemetry);
  };

  const handleCopy = async () => {
    const ok = await copyText(shareText);
    setCopyState(ok ? 'copied' : 'failed');
    sound.play(ok ? 'pop' : 'buzzer');
    window.setTimeout(() => setCopyState('idle'), 2200);
  };

  return (
    <div className={styles.overlay}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <div className={styles.receiptCol}>
          <canvas
            ref={canvasRef}
            className={styles.receipt}
            width={880}
            height={1480}
            role="img"
            aria-label={`Cancellation receipt. Final time ${formatTime(telemetry.finalScoreMs)}, rank ${rank.label}.`}
          />
        </div>
        <div className={styles.info}>
          <div className={styles.victory}>
            <img src={mascots.defeated} alt="Synergy Sam, defeated and waving a white flag" width={92} height={92} />
            <div>
              <div className={styles.eyebrow}>Subscription cancelled</div>
              <h2 className={styles.title} id="receipt-title">
                You escaped CloudSynergy Pro!
              </h2>
            </div>
          </div>

          {newBest && (
            <span className={styles.newBest}>
              <Trophy size={14} aria-hidden="true" /> New personal best
            </span>
          )}

          <div className={styles.summary}>
            <div className={styles.stat}>
              <div className={styles.statLabel}>Final time</div>
              <div className={styles.statValue}>{formatTime(telemetry.finalScoreMs)}</div>
            </div>
            <div className={styles.stat}>
              <div className={styles.statLabel}>Rank</div>
              <div className={styles.statValue}>{rank.tier}</div>
            </div>
            <div className={styles.stat}>
              <div className={styles.statLabel}>Personal best</div>
              <div className={styles.statValue}>{best ? formatTime(best.finalScoreMs) : '—'}</div>
            </div>
            <div className={styles.stat}>
              <div className={styles.statLabel}>Cursor travelled</div>
              <div className={styles.statValue}>{formatMetres(telemetry.mouseDistanceMetres)}</div>
            </div>
          </div>

          <pre className={styles.shareBox} aria-label="Spoiler-free share text">
            {shareText}
          </pre>

          <div className={styles.actions}>
            <button type="button" className={`${styles.button} ${styles.buttonPrimary}`} onClick={handleDownload} disabled={!ready}>
              <Download size={17} aria-hidden="true" />
              Download PNG
            </button>
            <button type="button" className={styles.button} onClick={handleCopy}>
              {copyState === 'copied' ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
              Copy Spoiler-Free Share Text
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.buttonGreen}`}
              onClick={() => {
                sound.play('click');
                onDaily();
              }}
            >
              <CalendarDays size={17} aria-hidden="true" />
              Play Daily Gauntlet
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                sound.play('click');
                onReplay();
              }}
            >
              <RotateCcw size={17} aria-hidden="true" />
              Speedrun Again
            </button>
          </div>
          <div className={styles.copied} role="status">
            {copyState === 'copied' && 'Share text copied to clipboard.'}
            {copyState === 'failed' && 'Could not access the clipboard. Select the text above to copy it.'}
            {copyState === 'idle' && (
              <button
                type="button"
                onClick={onHome}
                style={{ border: 'none', background: 'none', padding: 0, color: 'var(--text-deceptive)', textDecoration: 'underline', fontSize: 12.5 }}
              >
                Back to start
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
