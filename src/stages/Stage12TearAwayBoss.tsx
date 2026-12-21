import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Scissors } from 'lucide-react';
import { brand, mascots } from '../assets';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage12TearAwayBoss.module.css';

export default function Stage12TearAwayBoss({ dailyModifier, onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const [progress, setProgress] = useState(0);
  const [torn, setTorn] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [nudge, setNudge] = useState(false);
  const ticketRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const draggingRef = useRef(false);
  const lastMove = useRef(0);
  const nextCheckpoint = useRef(0.3);
  const tornRef = useRef(false);
  const completed = useRef(false);
  const lastSnip = useRef(0);
  const nudgeStrength = dailyModifier === 'double_drift' ? 0.12 : 0.06;
  const handleScale = dailyModifier === 'tiny_targets' ? 0.85 : 1;

  const setValue = (value: number) => {
    progressRef.current = value;
    setProgress(value);
  };

  const finish = () => {
    if (tornRef.current) return;
    tornRef.current = true;
    setTorn(true);
    setDragging(false);
    draggingRef.current = false;
    setValue(1);
    sound.play('rip');
    window.setTimeout(() => sound.play('thud'), 380);
    onMascotSpeak('Nooo! My beautiful certificate! …I will keep your seat warm.');
    window.setTimeout(() => {
      if (completed.current) return;
      completed.current = true;
      onComplete({});
    }, 1500);
  };

  const advanceTo = (value: number) => {
    if (tornRef.current) return;
    const clamped = Math.max(0, Math.min(1, value));
    if (clamped > progressRef.current) {
      const now = performance.now();
      if (now - lastSnip.current > 90) {
        lastSnip.current = now;
        sound.play('snip');
      }
    }
    setValue(Math.max(progressRef.current, clamped));
    lastMove.current = performance.now();

    if (progressRef.current >= nextCheckpoint.current && progressRef.current < 0.97) {
      nextCheckpoint.current += 0.3;
      // Sam tries to tape the tear back unless the player keeps dragging steadily.
      window.setTimeout(() => {
        if (tornRef.current) return;
        const steady = draggingRef.current && performance.now() - lastMove.current < 350;
        setNudge(true);
        window.setTimeout(() => setNudge(false), 450);
        if (!steady) {
          setValue(Math.max(0, progressRef.current - nudgeStrength));
          onMascotSpeak('Let me just tape that back together for you!');
        } else {
          onMascotSpeak('Stop tearing! I am trying to fix it!');
        }
      }, 120);
    }

    if (progressRef.current >= 0.995) finish();
  };

  useEffect(() => {
    // If the player pauses mid-tear, the tear slowly creeps back.
    const id = window.setInterval(() => {
      if (tornRef.current || progressRef.current <= 0) return;
      if (performance.now() - lastMove.current > 1200 && !draggingRef.current) {
        setValue(Math.max(0, progressRef.current - 0.0015 * (dailyModifier === 'double_drift' ? 2 : 1)));
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [dailyModifier]);

  const dragOrigin = useRef({ y: 0, progress: 0 });

  const progressFromPointer = (clientY: number) => {
    const rect = ticketRef.current?.getBoundingClientRect();
    if (!rect) return progressRef.current;
    const track = Math.max(rect.height - 36, 1);
    // Progress follows how far the pointer has travelled downward since the drag began.
    return dragOrigin.current.progress + (clientY - dragOrigin.current.y) / track;
  };

  const beginDrag = (clientX: number, clientY: number) => {
    if (tornRef.current) return;
    const rect = ticketRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Start from the scissors handle, or by swiping anywhere along the tear line near the current tear.
    const nearLine = Math.abs(clientX - (rect.left + rect.width / 2)) < rect.width * 0.3;
    const withinTicket = clientY >= rect.top - 30 && clientY <= rect.bottom + 30;
    if (!nearLine || !withinTicket) return;
    dragOrigin.current = { y: clientY, progress: progressRef.current };
    draggingRef.current = true;
    setDragging(true);
    lastMove.current = performance.now();
  };

  useEffect(() => {
    const move = (event: globalThis.PointerEvent) => {
      if (!draggingRef.current || tornRef.current) return;
      if (event.cancelable) event.preventDefault();
      const target = progressFromPointer(event.clientY);
      // Only allow steady forward movement; jumping far ahead is capped.
      if (target > progressRef.current) {
        advanceTo(Math.min(target, progressRef.current + 0.08));
      } else {
        lastMove.current = performance.now();
      }
    };
    const end = () => {
      draggingRef.current = false;
      setDragging(false);
    };
    // Touch events keep the swipe alive on mobile even if the browser cancels the pointer stream.
    const touchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch || !ticketRef.current?.contains(event.target as Node)) return;
      beginDrag(touch.clientX, touch.clientY);
      if (draggingRef.current && event.cancelable) event.preventDefault();
    };
    const touchMove = (event: TouchEvent) => {
      if (!draggingRef.current || tornRef.current) return;
      const touch = event.touches[0];
      if (!touch) return;
      if (event.cancelable) event.preventDefault();
      const target = progressFromPointer(touch.clientY);
      if (target > progressRef.current) {
        advanceTo(Math.min(target, progressRef.current + 0.08));
      } else {
        lastMove.current = performance.now();
      }
    };
    const touchEnd = (event: TouchEvent) => {
      if (event.touches.length === 0) end();
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('touchstart', touchStart, { passive: false });
    window.addEventListener('touchmove', touchMove, { passive: false });
    window.addEventListener('touchend', touchEnd);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('touchstart', touchStart);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('touchend', touchEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (tornRef.current) return;
    beginDrag(event.clientX, event.clientY);
    if (draggingRef.current && event.currentTarget instanceof HTMLButtonElement) {
      event.preventDefault();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (tornRef.current) return;
    if (event.key === 'ArrowDown' || event.key === ' ' || event.key === 'Enter' || event.key === 'ArrowRight') {
      event.preventDefault();
      draggingRef.current = true;
      advanceTo(progressRef.current + 0.05);
    }
  };

  const onKeyUp = () => {
    draggingRef.current = false;
  };

  const keepPlan = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    if (!tornRef.current) setValue(Math.max(0, progressRef.current - 0.2));
    onMascotSpeak('Tape applied! And a complimentary upgrade for your trouble.');
  };

  const percent = Math.round(progress * 100);

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Tear up your subscription certificate</h1>
      <p className={styles.subcopy}>
        Drag the scissors straight down the perforated line to tear the certificate in two. Swipe steadily and don&apos;t
        stop.
      </p>

      <div className={`${s.stageArea} ${torn ? s.isTorn : ''}`}>
        <div ref={ticketRef} className={`${s.ticket} ${torn ? s.ticketTorn : ''}`} onPointerDown={onPointerDown}>
          <div className={`${s.half} ${s.left}`}>
            <div className={s.certInner}>
              <img src={brand.logo} alt="" className={s.certLogo} width={120} height={32} />
              <div className={s.certTitle}>ACTIVE SUBSCRIPTION CERTIFICATE</div>
              <dl className={s.certDetails}>
                <div>
                  <dt>Subscriber</dt>
                  <dd>Valued Customer</dd>
                </div>
                <div>
                  <dt>Plan</dt>
                  <dd>CloudSynergy Pro</dd>
                </div>
                <div>
                  <dt>Billing</dt>
                  <dd>₹999 / month</dd>
                </div>
                <div>
                  <dt>Renews</dt>
                  <dd>Forever</dd>
                </div>
              </dl>
              <div className={s.certNo}>Certificate No. CS-PRO-000999</div>
            </div>
          </div>
          <div className={`${s.half} ${s.right}`}>
            <div className={s.certInner} aria-hidden="true">
              <img src={brand.logo} alt="" className={s.certLogo} width={120} height={32} />
              <div className={s.certTitle}>ACTIVE SUBSCRIPTION CERTIFICATE</div>
              <dl className={s.certDetails}>
                <div>
                  <dt>Status</dt>
                  <dd>{torn ? 'Cancelled' : 'Active'}</dd>
                </div>
                <div>
                  <dt>Auto-renew</dt>
                  <dd>{torn ? 'Disabled' : 'Enabled'}</dd>
                </div>
                <div>
                  <dt>Issued</dt>
                  <dd>2026</dd>
                </div>
                <div>
                  <dt>Happiness</dt>
                  <dd>Guaranteed*</dd>
                </div>
              </dl>
              <div className={s.certNo}>*Happiness not guaranteed after cancellation</div>
            </div>
          </div>

          <div className={s.perforation} aria-hidden="true" />
          <div className={s.tearLine} style={{ height: `${percent}%` }} aria-hidden="true" />

          {!torn && (
            <button
              type="button"
              className={`${s.scissors} ${dragging ? s.scissorsActive : ''}`}
              style={{ top: `calc(18px + (100% - 36px) * ${progress})`, transform: `translate(-50%, -50%) scale(${handleScale})` }}
              onPointerDown={onPointerDown}
              onKeyDown={onKeyDown}
              onKeyUp={onKeyUp}
              onContextMenu={(event) => event.preventDefault()}
              aria-label={`Scissors handle. Drag down to tear. ${percent}% torn. Use arrow down to tear with the keyboard.`}
            >
              <Scissors size={22} aria-hidden="true" />
            </button>
          )}

          <img
            src={mascots.unhinged}
            alt=""
            className={`${s.sam} ${nudge ? s.samNudge : ''} ${torn ? s.samGone : ''}`}
            style={{ top: `calc(${Math.min(percent, 85)}% - 30px)` }}
            width={200}
            height={200}
            draggable={false}
          />

          {torn && (
            <img src={brand.cancelledStamp} alt="Cancelled" className={s.stamp} width={220} height={90} />
          )}
        </div>

        {torn && (
          <div className={s.defeated} aria-hidden="true">
            <img src={mascots.defeated} alt="" width={200} height={200} />
          </div>
        )}
      </div>

      <div className={s.progressRow}>
        <div className={s.track} aria-hidden="true">
          <div className={s.fill} style={{ width: `${percent}%` }} />
        </div>
        <span className={`${s.percent} tabular`}>{torn ? 'Torn!' : `${percent}% torn`}</span>
      </div>

      <div className={styles.rowCenter}>
        <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={keepPlan} disabled={torn}>
          Tape It Back &amp; Keep My Plan
        </button>
      </div>
    </div>
  );
}
