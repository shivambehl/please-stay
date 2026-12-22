import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { AlertTriangle, BatteryLow, Power, X } from 'lucide-react';
import { stageArt } from '../assets';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage07HoldToConfirm.module.css';

const HOLD_MS = 4200;
const HOLD_SECONDS = (HOLD_MS / 1000).toFixed(1);
const RADIUS = 84;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type Distraction = 'battery' | 'restart' | 'confetti' | null;

export default function Stage07HoldToConfirm({ onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [distraction, setDistraction] = useState<Distraction>(null);
  const [batteryVisible, setBatteryVisible] = useState(false);
  const [restartVisible, setRestartVisible] = useState(false);
  const [restartCount, setRestartCount] = useState(3);
  const [confettiVisible, setConfettiVisible] = useState(false);
  const [releasedEarly, setReleasedEarly] = useState(false);
  const [done, setDone] = useState(false);

  const holdingRef = useRef(false);
  const startRef = useRef(0);
  const fired = useRef({ battery: false, restart: false, confetti: false });
  const frame = useRef(0);
  const completed = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const finish = useCallback(() => {
    if (completed.current) return;
    completed.current = true;
    holdingRef.current = false;
    setHolding(false);
    setDone(true);
    setProgress(1);
    setBatteryVisible(false);
    setRestartVisible(false);
    setConfettiVisible(false);
    sound.play('stage');
    onMascotSpeak(`You held on for the full ${HOLD_SECONDS} seconds. I respect it. I hate it, but I respect it.`);
    window.setTimeout(() => onComplete({}), 450);
  }, [onComplete, onMascotSpeak]);

  const tick = useCallback(() => {
    if (!holdingRef.current) return;
    const elapsed = performance.now() - startRef.current;
    setProgress(Math.min(1, elapsed / HOLD_MS));

    if (elapsed >= 1000 && !fired.current.battery) {
      fired.current.battery = true;
      setBatteryVisible(true);
      setDistraction('battery');
      sound.play('pop');
      onMascotSpeak('Oh no, your battery is low! Better stop and plug in.');
    }
    if (elapsed >= 2000 && !fired.current.restart) {
      fired.current.restart = true;
      setRestartVisible(true);
      setRestartCount(3);
      setDistraction('restart');
      sound.play('buzzer');
      onMascotSpeak('Your system is restarting! Quick, cancel the restart!');
    }
    if (elapsed >= 3100 && !fired.current.confetti) {
      fired.current.confetti = true;
      setConfettiVisible(true);
      setRestartVisible(false);
      setDistraction('confetti');
      sound.play('jingle');
      onMascotSpeak('Done! You can let go now! Really!');
    }
    if (elapsed >= HOLD_MS) {
      finish();
      return;
    }
    frame.current = requestAnimationFrame(tick);
  }, [finish, onMascotSpeak]);

  const startHold = useCallback(() => {
    if (holdingRef.current || completed.current) return;
    holdingRef.current = true;
    startRef.current = performance.now();
    fired.current = { battery: false, restart: false, confetti: false };
    setHolding(true);
    setReleasedEarly(false);
    setBatteryVisible(false);
    setRestartVisible(false);
    setConfettiVisible(false);
    setDistraction(null);
    sound.play('click');
    frame.current = requestAnimationFrame(tick);
  }, [tick]);

  const release = useCallback(() => {
    if (!holdingRef.current || completed.current) return;
    holdingRef.current = false;
    cancelAnimationFrame(frame.current);
    setHolding(false);
    setProgress(0);
    setReleasedEarly(true);
    setBatteryVisible(false);
    setRestartVisible(false);
    setConfettiVisible(false);
    setDistraction(null);
    sound.play('buzzer');
    onTrapTriggered('reset');
    onMascotSpeak('You let go early! The hold has been reset. Productivity thanks you.');
  }, [onMascotSpeak, onTrapTriggered]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  useEffect(() => {
    if (!restartVisible) return;
    const id = window.setInterval(() => setRestartCount((c) => (c > 1 ? c - 1 : 3)), 1000);
    return () => window.clearInterval(id);
  }, [restartVisible]);

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    startHold();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
      event.preventDefault();
      startHold();
    }
  };

  const onKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      release();
    }
  };

  const dismissBattery = () => {
    setBatteryVisible(false);
    sound.play('dismiss');
    onTrapTriggered('guilt_popup');
  };

  const cancelRestart = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    setRestartVisible(false);
    release();
    onMascotSpeak('Restart cancelled, and your plan has been upgraded for safety. You also let go.');
  };

  const dismissRestart = () => {
    setRestartVisible(false);
    sound.play('dismiss');
    onTrapTriggered('guilt_popup');
  };

  const seconds = (progress * (HOLD_MS / 1000)).toFixed(1);

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Press and HOLD for {HOLD_SECONDS} seconds to confirm you hate productivity.</h1>
      <p className={styles.subcopy}>
        Keep the button pressed with your mouse, finger, or the Spacebar. Releasing early resets your progress.
      </p>

      <div className={s.arena}>
        <button
          ref={buttonRef}
          type="button"
          className={`${s.holdButton} ${holding ? s.holding : ''} ${done ? s.done : ''} ${styles.cancelAction}`}
          onPointerDown={onPointerDown}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onContextMenu={(event) => event.preventDefault()}
          aria-label={`Press and hold for ${HOLD_SECONDS} seconds to confirm cancellation`}
        >
          <svg className={s.ring} viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r={RADIUS} className={s.ringTrack} />
            <circle
              cx="100"
              cy="100"
              r={RADIUS}
              className={s.ringFill}
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
            />
          </svg>
          <span className={s.holdLabel}>
            <span className={`${s.holdTime} tabular`}>{done ? `${HOLD_SECONDS}s` : `${seconds}s`}</span>
            <span className={s.holdHint}>{done ? 'Confirmed' : holding ? 'Keep holding…' : 'Hold to confirm'}</span>
          </span>
        </button>

        {confettiVisible && (
          <div className={s.confettiBanner} role="status">
            <div className={s.confettiBits} aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <span
                  key={i}
                  style={{
                    left: `${(i * 37) % 100}%`,
                    background: ['#4F46E5', '#059669', '#F59E0B', '#E11D48', '#0EA5E9'][i % 5],
                    animationDelay: `${(i % 6) * 90}ms`,
                  }}
                />
              ))}
            </div>
            <strong>Done! Release now!</strong>
            <span>Your cancellation has been… processed?</span>
          </div>
        )}
      </div>

      {releasedEarly && !holding && (
        <div className={`${styles.notice} ${styles.noticeError}`} role="status">
          Released too early. Progress reset to 0.0s.
        </div>
      )}

      <div className={styles.rowCenter}>
        <button
          type="button"
          className={`${styles.keepButton} ${styles.keepButtonSmall}`}
          onClick={() => {
            sound.play('jingle');
            onTrapTriggered('upgrade');
            onMascotSpeak('Loving productivity is a premium feature. Upgrade applied!');
          }}
        >
          Actually, I Love Productivity
        </button>
      </div>

      {batteryVisible && (
        <div className={s.batteryToast} role="alert">
          <img src={stageArt.osShield} alt="" width={44} height={44} />
          <div className={s.batteryText}>
            <strong>
              <BatteryLow size={15} aria-hidden="true" /> Low Battery
            </strong>
            <span>Your battery is running low (7%). Plug in your device to avoid losing progress.</span>
          </div>
          <button type="button" className={s.toastClose} onClick={dismissBattery} aria-label="Dismiss low battery alert">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {restartVisible && (
        <div className={s.restartOverlay} role="alertdialog" aria-labelledby="restart-title">
          <div className={s.restartCard}>
            <div className={s.restartIcon}>
              <Power size={30} aria-hidden="true" />
            </div>
            <h2 id="restart-title" className={s.restartTitle}>
              System Restarting in <span className="tabular">{restartCount}s</span>
            </h2>
            <p className={s.restartText}>
              <AlertTriangle size={14} aria-hidden="true" /> Unsaved work will be lost. Cancel the restart to keep your
              session.
            </p>
            <div className={s.restartActions}>
              <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={cancelRestart}>
                Cancel Restart
              </button>
              <button type="button" className={styles.deceptive} onClick={dismissRestart}>
                dismiss
              </button>
            </div>
          </div>
        </div>
      )}
      <span hidden>{distraction}</span>
    </div>
  );
}
