import { useRef, useState, type ChangeEvent } from 'react';
import { Sparkles } from 'lucide-react';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage03GaslightSurvey.module.css';

const MIN_CHARS = 60;

const REWRITES: [RegExp, string][] = [
  [/\bexpensive\b/gi, 'incredible value'],
  [/\bcancel(?:ling|ing|led|ed|s)?\b/gi, 'upgrade'],
  [/\bbad\b/gi, 'life-changing'],
  [/\bhate\b/gi, 'adore'],
  [/\bstop\b/gi, 'renew'],
];

const PRAISE_WORDS = [
  'incredible value',
  'upgrade',
  'life-changing',
  'adore',
  'renew',
  'love',
  'amazing',
  'great',
  'awesome',
  'fantastic',
  'wonderful',
  'perfect',
  'excellent',
];

export function applyPositivity(text: string): string {
  return REWRITES.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);
}

export function containsPraise(text: string): boolean {
  const lower = text.toLowerCase();
  return PRAISE_WORDS.some((word) => new RegExp(`\\b${word.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`).test(lower));
}

export default function Stage03GaslightSurvey({ onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const [text, setText] = useState('');
  const [assist, setAssist] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const completed = useRef(false);
  const spokeRewrite = useRef(false);

  const length = text.trim().length;
  const longEnough = length >= MIN_CHARS;

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const raw = event.target.value;
    if (assist) {
      const rewritten = applyPositivity(raw);
      if (rewritten !== raw && !spokeRewrite.current) {
        spokeRewrite.current = true;
        onMascotSpeak('I tidied up your wording so it reflects how you really feel. You are welcome!');
      }
      setText(rewritten);
    } else {
      setText(raw);
    }
    setMessage(null);
  };

  const submit = () => {
    if (!longEnough || completed.current) return;
    if (containsPraise(text)) {
      sound.play('buzzer');
      setMessage('Looks like you love us! No need to cancel.');
      onTrapTriggered('guilt_popup');
      onMascotSpeak('Aww, you love us! See? There is no reason to leave.');
      return;
    }
    completed.current = true;
    sound.play('stage');
    onComplete({});
  };

  const stay = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    onMascotSpeak('Staying is the most positive feedback of all!');
  };

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Before you go, tell us why you are leaving</h1>
      <p className={styles.subcopy}>
        Your feedback helps us improve. Please write at least {MIN_CHARS} characters explaining your decision to cancel
        CloudSynergy Pro.
      </p>

      <label className={s.label} htmlFor="exit-feedback">
        Reason for leaving <span className={s.required}>*</span>
      </label>
      <textarea
        id="exit-feedback"
        className={s.textarea}
        value={text}
        onChange={handleChange}
        rows={5}
        placeholder="Tell us honestly how you feel about CloudSynergy Pro…"
        spellCheck={false}
      />
      <div className={s.counterRow}>
        <span className={assist ? s.assistOn : s.assistOff}>
          <Sparkles size={12} aria-hidden="true" /> Positivity filtering {assist ? 'enabled' : 'disabled'}
        </span>
        <span className={`${s.counter} tabular ${longEnough ? s.counterOk : ''}`}>
          {length}/{MIN_CHARS} characters
        </span>
      </div>

      {message && (
        <div className={`${styles.notice} ${styles.noticeError}`} role="alert">
          {message}
        </div>
      )}

      <div className={styles.row}>
        <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={stay}>
          Never Mind, I Love It Here
        </button>
        <span className={styles.spacer} />
        <button
          type="button"
          className={`${styles.primary} ${styles.cancelAction}`}
          disabled={!longEnough}
          onClick={submit}
        >
          Submit Feedback &amp; Cancel
        </button>
      </div>

      <p className={s.disclaimer}>
        By submitting, you agree to our Feedback Processing Terms. Responses may be enhanced for tone and clarity using{' '}
        <label className={s.hiddenToggle}>
          <input
            type="checkbox"
            checked={assist}
            onChange={(event) => {
              setAssist(event.target.checked);
              setMessage(null);
              if (!event.target.checked) {
                sound.play('toggle');
                onMascotSpeak('You turned off AI Positivity Assist? That feels… very honest of you.');
              }
            }}
          />
          <span>AI Positivity Assist</span>
        </label>
        . CloudSynergy Inc. reserves the right to interpret feedback positively.
      </p>
    </div>
  );
}
