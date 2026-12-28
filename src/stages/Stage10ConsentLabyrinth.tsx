import { useRef, useState } from 'react';
import { Cookie, ShieldCheck } from 'lucide-react';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage10ConsentLabyrinth.module.css';

const PREFERENCES = [
  'Emotional Dependency Cookies',
  '3 AM Promo SMS',
  'Auto-Renew Forever',
  'Share Data with Partners',
  'Synergy Sam Sad Emails',
  'Surprise Price Increases',
  'Retention Phone Calls',
  'Desktop Guilt Notifications',
  'Birthday Upsell Offers',
];

/** Lights-Out style: toggling a switch also flips its orthogonal neighbours. */
const NEIGHBOURS: number[][] = [
  [1, 3],
  [0, 2, 4],
  [1, 5],
  [0, 4, 6],
  [1, 3, 5, 7],
  [2, 4, 8],
  [3, 7],
  [4, 6, 8],
  [5, 7],
];

export default function Stage10ConsentLabyrinth({ onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const [toggles, setToggles] = useState<boolean[]>(() => PREFERENCES.map(() => true));
  const [cascading, setCascading] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [flips, setFlips] = useState(0);
  const completed = useRef(false);
  const solvedRef = useRef(false);
  const cascadeTimers = useRef<number[]>([]);
  const cascadingActive = useRef(false);

  const clearCascadeTimers = () => {
    cascadeTimers.current.forEach((id) => window.clearTimeout(id));
    cascadeTimers.current = [];
    cascadingActive.current = false;
  };

  const allOff = toggles.every((value) => !value);

  const flip = (index: number) => {
    if (solvedRef.current || cascadingActive.current) return;
    sound.play('toggle');
    setFlips((f) => f + 1);
    setToggles((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      // Lights-Out nuisance: neighbouring switches flip as well.
      (NEIGHBOURS[index] ?? []).forEach((n) => {
        next[n] = !next[n];
      });
      if (next.every((value) => !value)) {
        solvedRef.current = true;
        window.setTimeout(() => setSolved(true), 0);
      }
      return next;
    });
    if (flips === 2) onMascotSpeak('Preferences are tricky, aren’t they? Accepting all is much simpler.');
  };

  const cascade = () => {
    if (completed.current) return;
    clearCascadeTimers();
    setCascading(null);
    setSolved(false);
    solvedRef.current = false;
    cascadingActive.current = true;
    onMascotSpeak('Who put that word there?! Fine… turning everything off.');
    PREFERENCES.forEach((_, i) => {
      const id = window.setTimeout(() => {
        sound.play('toggle');
        setCascading(i);
        setToggles((prev) => prev.map((value, index) => (index <= i ? false : value)));
        if (i === PREFERENCES.length - 1) {
          const doneId = window.setTimeout(() => {
            setCascading(null);
            solvedRef.current = true;
            setSolved(true);
          }, 180);
          cascadeTimers.current.push(doneId);
        }
      }, i * 90);
      cascadeTimers.current.push(id);
    });
  };

  const acceptAll = () => {
    if (completed.current) return;
    sound.play('jingle');
    onTrapTriggered('upgrade');
    clearCascadeTimers();
    setCascading(null);
    solvedRef.current = false;
    setSolved(false);
    setToggles(PREFERENCES.map(() => true));
    onMascotSpeak('All preferences accepted! Your loyalty has been upgraded.');
  };

  const proceed = () => {
    if (!allOff || completed.current) return;
    completed.current = true;
    clearCascadeTimers();
    sound.play('stage');
    onComplete({});
  };

  return (
    <div className={styles.stage}>
      <div className={s.titleRow}>
        <Cookie size={22} color="#4F46E5" aria-hidden="true" />
        <h1 className={styles.heading}>Manage your retention preferences</h1>
      </div>
      <p className={styles.subcopy}>
        Before leaving, please manage your 9 essential retention preferences. Turn every preference off to continue
        cancelling.
      </p>

      <div className={s.grid} role="group" aria-label="Retention preferences">
        {PREFERENCES.map((label, index) => {
          const on = toggles[index] ?? false;
          return (
            <button
              key={label}
              type="button"
              role="switch"
              aria-checked={on}
              className={`${s.tile} ${on ? s.tileOn : s.tileOff} ${cascading === index ? s.tileCascade : ''}`}
              onClick={() => flip(index)}
              disabled={completed.current}
              style={{ transitionDelay: cascading !== null ? '0ms' : undefined }}
            >
              <span className={s.tileLabel}>{label}</span>
              <span className={`${s.switch} ${on ? s.switchOn : ''}`} aria-hidden="true">
                <span className={s.knob} />
              </span>
            </button>
          );
        })}
      </div>

      <div className={s.status} aria-live="polite">
        <ShieldCheck size={14} aria-hidden="true" />
        {toggles.filter(Boolean).length} of 9 preferences active
        {solved && <span className={s.statusOk}> · All preferences disabled</span>}
      </div>

      <div className={s.actions}>
        <button type="button" className={styles.keepButton} onClick={acceptAll}>
          Accept All &amp; Stay
        </button>
        <p className={s.finePrint}>
          By continuing you agree to stay forever unless you click{' '}
          <button type="button" className={s.here} onClick={cascade}>
            here
          </button>
          .
        </p>
        <button
          type="button"
          className={`${styles.primary} ${styles.cancelAction}`}
          disabled={!allOff}
          onClick={proceed}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
