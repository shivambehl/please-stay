import { useRef, useState } from 'react';
import { Check, RefreshCw, ShieldCheck } from 'lucide-react';
import { captchaImages } from '../assets';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage11GuiltCaptcha.module.css';

export default function Stage11GuiltCaptcha({ onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [caption, setCaption] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const completed = useRef(false);

  const toggle = (index: number) => {
    sound.play('click');
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
        setCaption(null);
      } else {
        next.add(index);
        const guilt = captchaImages[index]?.guilt ?? 'Really?';
        setCaption(guilt);
        onMascotSpeak(guilt);
      }
      return next;
    });
    setError(null);
  };

  const verify = () => {
    if (selected.size === 0) {
      setError('Please select all matching images before verifying.');
      sound.play('buzzer');
      return;
    }
    sound.play('buzzer');
    setFailures((f) => f + 1);
    setError('Incorrect. Clearly you need CloudSynergy Pro.');
    onTrapTriggered('guilt_popup');
    onMascotSpeak('Incorrect! See, nothing makes you happy without CloudSynergy Pro.');
  };

  const skip = () => {
    if (completed.current) return;
    if (selected.size > 0) {
      sound.play('buzzer');
      setFailures((f) => f + 1);
      setError('You selected images, so they must make you happy. Verification failed.');
      onTrapTriggered('guilt_popup');
      return;
    }
    completed.current = true;
    sound.play('stage');
    onMascotSpeak('None of them? You found nothing happy out there… and you still want to leave?');
    onComplete({});
  };

  const reset = () => {
    setSelected(new Set());
    setCaption(null);
    setError(null);
    sound.play('dismiss');
  };

  const stay = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    onMascotSpeak('Happiness restored! And upgraded.');
  };

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Final security check</h1>
      <p className={styles.subcopy}>Prove you are a human who is ready to leave CloudSynergy Pro.</p>

      <div className={s.captcha}>
        <div className={s.captchaHeader}>
          <p>
            Select all images where you feel <strong>genuinely happy</strong> without CloudSynergy Pro.
          </p>
          <button type="button" className={s.refresh} onClick={reset} aria-label="Reset selection">
            <RefreshCw size={18} aria-hidden="true" />
          </button>
        </div>

        <div className={s.grid}>
          {captchaImages.map((image, index) => {
            const isSelected = selected.has(index);
            return (
              <button
                key={image.src}
                type="button"
                className={`${s.tile} ${isSelected ? s.tileSelected : ''}`}
                aria-pressed={isSelected}
                aria-label={image.alt}
                onClick={() => toggle(index)}
              >
                <img src={image.src} alt={image.alt} width={240} height={240} draggable={false} />
                {isSelected && (
                  <span className={s.check} aria-hidden="true">
                    <Check size={14} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className={s.captionArea} aria-live="polite">
          {caption && <span className={s.caption}>{caption}</span>}
        </div>

        {error && (
          <div className={`${styles.notice} ${styles.noticeError}`} role="alert">
            {error}
          </div>
        )}

        <div className={s.footerRow}>
          <span className={s.brand}>
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              <strong>SynergyCaptcha</strong>
              <small>Privacy · Terms</small>
            </span>
          </span>
          <button
            type="button"
            className={`${s.skip} ${failures > 0 ? s.skipVisible : ''} ${styles.cancelAction}`}
            onClick={skip}
          >
            Skip / None of these
          </button>
          <button type="button" className={s.verify} onClick={verify}>
            Verify
          </button>
        </div>
      </div>

      <div className={styles.rowCenter}>
        <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={stay}>
          I&apos;m Happy With CloudSynergy
        </button>
      </div>
    </div>
  );
}
