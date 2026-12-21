import { useCallback, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { Heart, Sparkles } from 'lucide-react';
import { stageArt } from '../assets';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage01ButtonSwap.module.css';

const SWAPS_BEFORE_SETTLING = 2;

export default function Stage01ButtonSwap({ dailyModifier, onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const [swapped, setSwapped] = useState(false);
  const [dodges, setDodges] = useState(0);
  const [shaking, setShaking] = useState(false);
  const completed = useRef(false);
  const dodgesRef = useRef(0);
  const lastDodgeAt = useRef(0);
  const touchDodged = useRef(false);

  const tiny = dailyModifier === 'tiny_targets';

  const finish = useCallback(
    (secret: boolean) => {
      if (completed.current) return;
      completed.current = true;
      sound.play('stage');
      onComplete({ usedSecretSkip: secret });
    },
    [onComplete],
  );

  const dodge = useCallback(() => {
    if (dodgesRef.current >= SWAPS_BEFORE_SETTLING) return;
    const now = performance.now();
    if (now - lastDodgeAt.current < 250) return;
    lastDodgeAt.current = now;
    dodgesRef.current += 1;
    setDodges(dodgesRef.current);
    setSwapped((value) => !value);
    sound.play('pop');
    onMascotSpeak(
      dodgesRef.current === 1
        ? 'Oops! Those buttons got a little shy. Maybe keep your happiness instead?'
        : 'Still chasing that link? The big green button is right there, friend.',
    );
  }, [onMascotSpeak]);

  const handleCancelPointerEnter = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') dodge();
  };

  const handleCancelPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    touchDodged.current = false;
    if (event.pointerType === 'touch' && dodgesRef.current < SWAPS_BEFORE_SETTLING) {
      event.preventDefault();
      touchDodged.current = true;
      dodge();
    }
  };

  const handleCancelClick = (event: MouseEvent<HTMLButtonElement>) => {
    // Keyboard activation (Enter/Space) produces a click with detail 0 and skips the swap.
    if (event.detail === 0) {
      finish(true);
      return;
    }
    if (touchDodged.current) {
      touchDodged.current = false;
      return;
    }
    if (dodgesRef.current < SWAPS_BEFORE_SETTLING) {
      dodge();
      return;
    }
    finish(false);
  };

  const handleCancelKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      finish(true);
    }
  };

  const handleKeep = () => {
    onTrapTriggered('upgrade');
    sound.play('jingle');
    setShaking(true);
    window.setTimeout(() => setShaking(false), 340);
    onMascotSpeak('Wonderful choice! Your happiness has been locked in. Cancellation is still available… somewhere.');
  };

  return (
    <div className={styles.stage}>
      <div className={s.banner}>
        <img src={stageArt.sadCloud} alt="" width={140} height={90} className={s.bannerArt} />
        <div>
          <p className={s.bannerTitle}>We&apos;re sad to see you even think about leaving.</p>
          <p className={s.bannerText}>
            12,481 teams rely on CloudSynergy Pro every day. Your happiness matters to us more than anything.
          </p>
        </div>
      </div>

      <h1 className={styles.heading}>Are you sure you want to cancel your subscription?</h1>
      <p className={styles.subcopy}>
        Cancelling means losing Synergy AI, unlimited dashboards, and Sam&apos;s daily motivational emails. Most customers
        choose to keep their happiness.
      </p>

      <div
        className={`${s.buttonArea} ${shaking ? 'shake' : ''}`}
        data-swapped={swapped}
        onPointerMove={(event) => {
          if (event.pointerType !== 'mouse' || dodgesRef.current >= SWAPS_BEFORE_SETTLING) return;
          const target = event.currentTarget.querySelector<HTMLElement>('[data-cancel]');
          if (!target) return;
          const rect = target.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const distance = Math.hypot(event.clientX - cx, event.clientY - cy);
          if (distance < Math.max(rect.width, 70) * 0.9) dodge();
        }}
      >
        <button
          type="button"
          className={`${styles.keepButton} ${s.keep} ${swapped ? s.slotB : s.slotA}`}
          onClick={handleKeep}
        >
          <Heart size={18} fill="currentColor" aria-hidden="true" />
          Keep My Happiness (Recommended)
        </button>
        <button
          type="button"
          data-cancel
          className={`${styles.deceptive} ${s.cancel} ${swapped ? s.slotA : s.slotB} ${tiny ? styles.tinyTarget : ''}`}
          onPointerEnter={handleCancelPointerEnter}
          onPointerDown={handleCancelPointerDown}
          onClick={handleCancelClick}
          onKeyDown={handleCancelKeyDown}
          aria-label="cancel subscription"
        >
          cancel
        </button>
      </div>

      <div className={s.perks}>
        <Sparkles size={14} aria-hidden="true" />
        <span>
          {dodges >= SWAPS_BEFORE_SETTLING
            ? 'Fine. The cancel link has stopped moving.'
            : 'Recommended by 99.8% of customers who almost left.'}
        </span>
      </div>
    </div>
  );
}
