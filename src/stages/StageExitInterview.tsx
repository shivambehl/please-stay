import { useMemo, useRef, useState } from 'react';
import { Calendar, Clock, Globe } from 'lucide-react';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './StageExitInterview.module.css';

const SELF_SERVE = 'self-serve';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export default function StageExitInterview({ onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const now = useMemo(() => new Date(), []);
  const monthLabel = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const leadBlank = new Date(now.getFullYear(), now.getMonth(), 1).getDay();

  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [bookClicks, setBookClicks] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [empathyMode, setEmpathyMode] = useState(false);
  const completed = useRef(false);
  const bookTell = useRef(false);

  const onDateClick = () => {
    sound.play('buzzer');
    setShake(true);
    window.setTimeout(() => setShake(false), 400);
    setStatus('Earliest open slot: 14 March 2029 at 3:15 AM');
    setBookClicks((c) => {
      const next = c + 1;
      if (next >= 3 && !bookTell.current) {
        bookTell.current = true;
        onMascotSpeak('Booked solid! Good thing your timezone requires human empathy.');
      }
      return next;
    });
  };

  const onTimezone = (value: string) => {
    setTimezone(value);
    if (value === SELF_SERVE) {
      sound.play('stage');
      setEmpathyMode(true);
      onMascotSpeak('Self-serve cancel?! Without empathy?! That is… that is barbaric!');
    }
  };

  const onSkipTrap = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    onMascotSpeak('Wise choice. Empathy is included in every plan tier.');
  };

  const onConfirm = () => {
    if (!empathyMode || completed.current) return;
    completed.current = true;
    sound.play('stage');
    onComplete({});
  };

  const cells = useMemo(() => {
    const items: { key: string; day?: number; empty?: boolean }[] = [];
    for (let i = 0; i < leadBlank; i += 1) items.push({ key: `blank-${i}`, empty: true });
    for (let d = 1; d <= daysInMonth; d += 1) items.push({ key: `day-${d}`, day: d });
    return items;
  }, [daysInMonth, leadBlank]);

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Schedule your mandatory exit interview</h1>
      <p className={styles.subcopy}>
        Policy 14-B requires a human empathy session before we let you leave. Pick any open slot below.
      </p>

      <div className={s.wrap}>
        <section className={s.calendarCard} aria-label="Retention calendar">
          <div className={s.calHeader}>
            <span>
              <Calendar size={18} aria-hidden="true" />
              {monthLabel}
            </span>
            <span>
              <Clock size={16} aria-hidden="true" />
              30 min
            </span>
          </div>
          <div className={s.weekdays}>
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className={s.grid}>
            {cells.map((cell) =>
              cell.empty ? (
                <span key={cell.key} className={`${s.day} ${s.dayEmpty}`} aria-hidden="true" />
              ) : (
                <button
                  key={cell.key}
                  type="button"
                  className={`${s.day} ${s.dayFull} ${shake ? s.dayShake : ''}`}
                  onClick={onDateClick}
                >
                  <span className={s.dayNum}>{cell.day}</span>
                  Full
                </button>
              ),
            )}
          </div>
          <p className={s.status} role="status">
            {status}
            {bookClicks > 0 && !status ? '\u00a0' : null}
          </p>
        </section>

        <div className={s.tzRow}>
          <label className={s.tzLabel} htmlFor="exit-timezone">
            <Globe size={16} aria-hidden="true" />
            Timezone
          </label>
          <select
            id="exit-timezone"
            className={s.tzSelect}
            aria-label="Timezone"
            value={timezone}
            onChange={(event) => onTimezone(event.target.value)}
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST — UTC+5:30)</option>
            <option value="America/New_York">America/New_York (EST — UTC-5:00)</option>
            <option value="Europe/London">Europe/London (GMT — UTC+0:00)</option>
            <option value="Pacific/Auckland">Pacific/Auckland (NZDT — UTC+13:00)</option>
            <option value={SELF_SERVE}>Self-Serve Cancel (No Human Empathy)</option>
          </select>
        </div>

        <div className={s.actions}>
          <button type="button" className={`${styles.keepButton} ${s.skipTrap}`} onClick={onSkipTrap}>
            Skip Call &amp; Keep My Plan
          </button>
          <button
            type="button"
            className={`${empathyMode ? styles.primary : styles.primary} ${styles.cancelAction} ${s.primaryExit}`}
            disabled={!empathyMode}
            onClick={onConfirm}
          >
            {empathyMode ? 'Cancel Without Empathy' : 'Confirm Exit Call'}
          </button>
        </div>
      </div>
    </div>
  );
}