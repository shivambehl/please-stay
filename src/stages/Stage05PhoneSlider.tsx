import { useMemo, useRef, useState, type FormEvent, type MouseEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { Phone, Keyboard } from 'lucide-react';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import { mulberry32 } from '../engine/prng';
import styles from './stages.module.css';
import s from './Stage05PhoneSlider.module.css';

const MAX = 9_999_999_999;

function pad(value: number): string {
  return String(Math.max(0, Math.min(MAX, Math.round(value)))).padStart(10, '0');
}

export default function Stage05PhoneSlider({ onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const target = useMemo(() => {
    const random = mulberry32(Math.floor(Math.random() * 2 ** 31));
    const first = 6 + Math.floor(random() * 4);
    let digits = String(first);
    for (let i = 0; i < 9; i += 1) digits += String(Math.floor(random() * 10));
    return digits;
  }, []);
  const [sliderValue, setSliderValue] = useState(5_000_000_000);
  const [keypad, setKeypad] = useState(false);
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const completed = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const sliderAttempts = useRef(0);
  const gestureChanged = useRef(false);
  const hintGiven = useRef(false);

  const sliderText = pad(sliderValue);
  const matches = keypad ? typed === target : sliderText === target;

  const complete = () => {
    if (completed.current) return;
    completed.current = true;
    sound.play('stage');
    onComplete({});
  };

  const verify = (event?: FormEvent) => {
    event?.preventDefault();
    if (matches) {
      complete();
      return;
    }
    sound.play('buzzer');
    setMessage(
      keypad
        ? 'That number does not match the verification code. Check each digit.'
        : `Close, but ${sliderText} is not ${target}. Precision matters for your security.`,
    );
    onMascotSpeak('Security first! Nudge the slider just a tiny bit more.');
  };

  const finishSliderAttempt = () => {
    if (!gestureChanged.current || keypad || completed.current) {
      gestureChanged.current = false;
      return;
    }
    gestureChanged.current = false;
    if (sliderText === target) return;
    sliderAttempts.current += 1;
    if (sliderAttempts.current >= 2 && !hintGiven.current) {
      hintGiven.current = true;
      onMascotSpeak('Okay, okay… the slider is being difficult. There is an accessibility link in the footer. It says “keypad”. You did not hear that from me.');
    }
  };

  const focusKeypadField = () => {
    const el = inputRef.current;
    if (!el) return;
    el.focus({ preventScroll: false });
    try {
      const end = el.value.length;
      el.setSelectionRange(end, end);
    } catch {
      /* tel inputs on some browsers */
    }
  };

  const enableKeypad = (event?: MouseEvent | PointerEvent) => {
    event?.preventDefault();
    if (keypad || completed.current) return;
    flushSync(() => {
      setKeypad(true);
      setMessage(null);
    });
    const el = inputRef.current;
    if (el) {
      el.readOnly = false;
      el.tabIndex = 0;
    }
    focusKeypadField();
    sound.play('toggle');
    onMascotSpeak('Oh. You found the accessibility keypad. How… accessible.');
  };

  const upgrade = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    onMascotSpeak('Verification skipped, upgrade applied. Efficiency!');
  };

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Verify your 10-digit mobile number to confirm cancellation.</h1>
      <p className={styles.subcopy}>
        For your protection, match the verification code below exactly. Slide to the number registered on your account.
      </p>

      <div className={s.codeCard}>
        <span className={s.codeLabel}>
          <Phone size={14} aria-hidden="true" /> Verification code
        </span>
        <span className={`${s.code} tabular`} aria-label={`Verification code ${target.split('').join(' ')}`}>
          {target}
        </span>
      </div>

      <form onSubmit={verify} className={s.form}>
        {!keypad && (
          <div className={s.sliderBlock}>
            <div className={`${s.readout} tabular`} aria-live="polite">
              {sliderText}
            </div>
            <input
              type="range"
              className={s.slider}
              min={0}
              max={MAX}
              step={1}
              value={sliderValue}
              aria-label="Mobile number slider"
              aria-valuetext={sliderText}
              onPointerDown={() => {
                gestureChanged.current = false;
              }}
              onPointerUp={() => {
                finishSliderAttempt();
              }}
              onPointerCancel={() => {
                finishSliderAttempt();
              }}
              onKeyUp={(event) => {
                if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
                  finishSliderAttempt();
                }
              }}
              onChange={(event) => {
                setSliderValue(Number(event.target.value));
                setMessage(null);
                gestureChanged.current = true;
              }}
            />
            <div className={`${s.rangeLabels} tabular`}>
              <span>0000000000</span>
              <span>9999999999</span>
            </div>
          </div>
        )}

        <div className={keypad ? s.keypad : s.keypadPreload} aria-hidden={!keypad}>
          <label htmlFor="phone-keypad" className={s.inputLabel}>
            <Keyboard size={14} aria-hidden="true" /> Enter the 10-digit code
          </label>
          <input
            ref={inputRef}
            id="phone-keypad"
            type="tel"
            readOnly={!keypad}
            tabIndex={keypad ? 0 : -1}
            className={`${s.input} tabular ${keypad ? '' : s.inputPreload} ${typed === target ? s.inputMatch : ''}`}
            inputMode="numeric"
            enterKeyHint="done"
            autoComplete="one-time-code"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            pattern="[0-9]*"
            maxLength={10}
            value={typed}
            placeholder="0000000000"
            onChange={(event) => {
              if (!keypad) return;
              const value = event.target.value.replace(/\D/g, '').slice(0, 10);
              setTyped(value);
              setMessage(null);
              if (value === target) {
                window.setTimeout(complete, 250);
              }
            }}
          />
          {keypad && <span className={`${s.digits} tabular`}>{typed.length}/10 digits</span>}
        </div>

        {message && (
          <div className={`${styles.notice} ${styles.noticeError}`} role="alert">
            {message}
          </div>
        )}

        <div className={styles.row}>
          <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={upgrade}>
            Skip Verification &amp; Upgrade
          </button>
          <span className={styles.spacer} />
          <button type="submit" className={`${styles.primary} ${styles.cancelAction}`}>
            Verify &amp; Cancel
          </button>
        </div>
      </form>

      <p className={styles.footer}>
        © 2026 CloudSynergy Inc. • Accessibility:{' '}
        {keypad ? (
          <span className={s.footerLinkActive}>keypad</span>
        ) : (
          <button type="button" className={s.footerLink} onClick={(event) => enableKeypad(event)}>
            keypad
          </button>
        )}
      </p>
    </div>
  );
}
