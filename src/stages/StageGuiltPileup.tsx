import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { GripHorizontal, X } from 'lucide-react';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './StageGuiltPileup.module.css';

const DISMISS_PX = 90;

const MODAL_DEFS = [
  { id: 'team', title: 'Your team will miss you!', trap: 'Stay for the Team', stack: 0 },
  { id: 'streak', title: 'Think of your 47-day synergy streak!', trap: 'Protect My Streak', stack: 1 },
  { id: 'sam', title: 'Synergy Sam is crying right now', trap: 'Cheer Sam Up & Upgrade', stack: 2 },
  { id: 'competitors', title: 'Competitors are 94% sadder', trap: 'Keep CloudSynergy Pro', stack: 3 },
] as const;

type ModalId = (typeof MODAL_DEFS)[number]['id'];

interface ModalState {
  offsetX: number;
  offsetY: number;
  dismissed: boolean;
}

function initialModals(): Record<ModalId, ModalState> {
  return {
    team: { offsetX: 0, offsetY: 0, dismissed: false },
    streak: { offsetX: 0, offsetY: 0, dismissed: false },
    sam: { offsetX: 0, offsetY: 0, dismissed: false },
    competitors: { offsetX: 0, offsetY: 0, dismissed: false },
  };
}

export default function StageGuiltPileup({ dailyModifier, onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const tiny = dailyModifier === 'tiny_targets';
  const [modals, setModals] = useState(initialModals);
  const [dragging, setDragging] = useState<ModalId | null>(null);
  const [shakeId, setShakeId] = useState<ModalId | null>(null);
  const [closeMsgId, setCloseMsgId] = useState<ModalId | null>(null);
  const completed = useRef(false);
  const dragOrigin = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const closeFails = useRef(0);
  const closeTell = useRef(false);
  const escapeTimes = useRef<number[]>([]);
  const secretSkip = useRef(false);
  const pointerId = useRef<number | null>(null);

  const activeCount = useMemo(() => MODAL_DEFS.filter((m) => !modals[m.id].dismissed).length, [modals]);
  const canConfirm = activeCount === 0;

  const scatterAll = () => {
    setModals((prev) => {
      const next = { ...prev };
      for (const m of MODAL_DEFS) {
        next[m.id] = {
          ...next[m.id],
          dismissed: true,
          offsetX: (m.stack % 2 === 0 ? -1 : 1) * (180 + m.stack * 24),
          offsetY: -120 - m.stack * 18,
        };
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || completed.current) return;
      const now = Date.now();
      escapeTimes.current = escapeTimes.current.filter((t) => now - t < 900);
      escapeTimes.current.push(now);
      if (escapeTimes.current.length >= 3) {
        secretSkip.current = true;
        scatterAll();
        sound.play('jingle');
        onMascotSpeak('Fine! Scatter! But you still have to click Confirm. I am not crying.');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modals, onMascotSpeak]);

  const onConfirm = () => {
    if (!canConfirm || completed.current) return;
    completed.current = true;
    sound.play('stage');
    onComplete(secretSkip.current ? { usedSecretSkip: true } : {});
  };

  const onCloseClick = (id: ModalId) => {
    setShakeId(id);
    setCloseMsgId(id);
    window.setTimeout(() => setShakeId(null), 450);
    sound.play('buzzer');
    closeFails.current += 1;
    if (closeFails.current >= 2 && !closeTell.current) {
      closeTell.current = true;
      onMascotSpeak("Whatever you do, don't drag those popups out of the way!");
    }
  };

  const onTrap = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    onMascotSpeak('That is the spirit! Staying is always the right choice.');
  };

  const onPointerDown = (id: ModalId) => (event: ReactPointerEvent) => {
    if (modals[id].dismissed) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerId.current = event.pointerId;
    dragOrigin.current = {
      x: event.clientX,
      y: event.clientY,
      ox: modals[id].offsetX,
      oy: modals[id].offsetY,
    };
    setDragging(id);
  };

  const onPointerMove = (id: ModalId) => (event: ReactPointerEvent) => {
    if (dragging !== id || pointerId.current !== event.pointerId) return;
    const dx = event.clientX - dragOrigin.current.x;
    const dy = event.clientY - dragOrigin.current.y;
    setModals((prev) => ({
      ...prev,
      [id]: { ...prev[id], offsetX: dragOrigin.current.ox + dx, offsetY: dragOrigin.current.oy + dy },
    }));
  };

  const onPointerUp = (id: ModalId) => (event: ReactPointerEvent) => {
    if (dragging !== id) return;
    setDragging(null);
    pointerId.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* not captured */
    }
    let dismissed = false;
    setModals((prev) => {
      const state = prev[id];
      const dist = Math.hypot(state.offsetX, state.offsetY);
      if (dist < DISMISS_PX) return prev;
      dismissed = true;
      return {
        ...prev,
        [id]: {
          ...prev[id],
          dismissed: true,
          offsetX: state.offsetX * 1.8,
          offsetY: state.offsetY * 1.4,
        },
      };
    });
    if (dismissed) {
      onTrapTriggered('guilt_popup');
      sound.play('toggle');
    }
  };

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>We need to process your feelings first</h1>
      <p className={styles.subcopy}>
        Our empathy engine detected unresolved synergy. Please acknowledge each retention signal before cancelling.
      </p>

      <div className={s.arena}>
        <div className={s.confirmLayer}>
          <button
            type="button"
            className={`${styles.primary} ${styles.cancelAction} ${s.confirmBtn}`}
            disabled={!canConfirm}
            onClick={onConfirm}
            style={tiny ? { transform: 'scale(0.85)' } : undefined}
          >
            Confirm Cancellation
          </button>
        </div>

        <div className={s.modalStack}>
          {MODAL_DEFS.map((def) => {
            const state = modals[def.id];
            const stackX = def.stack * 6;
            const stackY = def.stack * 5;
            const tx = stackX + state.offsetX;
            const ty = stackY + state.offsetY;
            return (
              <article
                key={def.id}
                data-guilt-modal
                className={`${s.modal} ${dragging === def.id ? s.modalDragging : ''} ${state.dismissed ? s.modalDismissed : ''} ${shakeId === def.id ? s.modalShake : ''}`}
                style={{
                  zIndex: 10 + def.stack,
                  transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px))`,
                  ['--tx' as string]: `${tx}px`,
                  ['--ty' as string]: `${ty}px`,
                }}
                aria-hidden={state.dismissed}
              >
                <header
                  className={s.header}
                  onPointerDown={onPointerDown(def.id)}
                  onPointerMove={onPointerMove(def.id)}
                  onPointerUp={onPointerUp(def.id)}
                  onPointerCancel={onPointerUp(def.id)}
                >
                  <GripHorizontal size={18} className={s.grip} aria-hidden="true" />
                  <span className={s.grip}>Drag aside</span>
                  <button type="button" className={s.closeBtn} aria-label="Close" onClick={() => onCloseClick(def.id)}>
                    <X size={18} />
                  </button>
                </header>
                <div className={s.body}>
                  <p className={s.title}>{def.title}</p>
                  <button type="button" className={`${styles.keepButton} ${s.trapBtn}`} onClick={onTrap}>
                    {def.trap}
                  </button>
                  {closeMsgId === def.id && (
                    <p className={s.closeMsg} role="status">
                      You can&apos;t just close feelings.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}