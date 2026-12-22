import { useCallback, useEffect, useRef, useState, type UIEvent } from 'react';
import { AlertTriangle, FileText, ScrollText } from 'lucide-react';
import { stageArt } from '../assets';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage06HostileTerms.module.css';

const CLAUSES = [
  'The Subscriber acknowledges that cancellation is a feeling, and feelings are temporary.',
  '“Cancellation” shall mean the act of continuing to subscribe, but with extra steps.',
  'CloudSynergy reserves the right to miss the Subscriber deeply and to express this via email.',
  'Any attempt to leave shall be interpreted as a request for a personalised retention offer.',
  'The Subscriber agrees that Synergy Sam has feelings and that those feelings are legally binding.',
  'Refunds are available in the form of gratitude, which is non-transferable.',
  'Scrolling to the bottom of this agreement constitutes reading, understanding, and mild regret.',
  'The Subscriber shall not compare CloudSynergy Pro to free alternatives, spreadsheets, or sticky notes.',
  'Downtime is redefined as “a moment of mindful digital rest” and is billable.',
  'Unused features remain the property of the Subscriber’s unfulfilled potential.',
  'The Subscriber agrees to refer to all bugs as “surprise features” in public forums.',
  'Cancellation requests submitted on weekends will be processed on the following weekend.',
  'CloudSynergy may contact the Subscriber’s future self to confirm this decision.',
  'The Subscriber’s data will be retained for safekeeping, nostalgia, and marketing.',
  'By reading this clause, the Subscriber confirms enthusiasm for clauses 1 through 14.',
  'Team Velocity metrics will continue to be calculated whether or not the team exists.',
  'The Subscriber waives the right to say “I never use it anyway.”',
  'Synergy AI may generate a heartfelt poem in response to any cancellation attempt.',
  'Discounts offered during cancellation expire immediately upon being appreciated.',
  'The Subscriber agrees that ₹999 per month is a small price for inner peace.',
  'Any silence lasting longer than three seconds shall be taken as agreement.',
  'CloudSynergy is not responsible for productivity lost while reading these terms.',
  'The phrase “final answer” has no meaning within the CloudSynergy ecosystem.',
  'The Subscriber agrees to keep at least one browser tab open to CloudSynergy at all times, spiritually.',
  'Loyalty points may be redeemed for more loyalty.',
  'This agreement is governed by the laws of optimism.',
  'The Subscriber acknowledges that leaving is easy; being remembered is forever.',
  'Headings in this document are decorative and may contradict the text beneath them.',
  'If any clause is found unenforceable, it will be replaced with two friendlier clauses.',
  'By reaching this final clause, the Subscriber confirms they have read and accept everything above, including the parts they skipped.',
];

const UNLOCK_RATIO = 0.96;

const OPTIONS = [
  { label: 'CloudHappiness Inc.', correct: false },
  { label: 'CloudSynergy Pro', correct: true },
  { label: 'SynergyCloud Plus', correct: false },
];

export default function Stage06HostileTerms({ dailyModifier, onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const [attentionOpen, setAttentionOpen] = useState(false);
  const [attentionDone, setAttentionDone] = useState(false);
  const [wrong, setWrong] = useState(false);
  const lastUserScroll = useRef(performance.now());
  const programmatic = useRef(false);
  const completed = useRef(false);
  const attentionDoneRef = useRef(false);
  const unlockedRef = useRef(false);
  const attentionOpenRef = useRef(false);
  const driftSpeed = dailyModifier === 'double_drift' ? 2 : 1;

  // The displayed percentage and the unlock threshold both read this normalized ratio.
  const measure = useCallback(() => {
    const box = boxRef.current;
    if (!box) return 0;
    const max = box.scrollHeight - box.clientHeight;
    if (max <= 0) return 1;
    return Math.min(1, Math.max(0, box.scrollTop / max));
  }, []);

  const latchUnlock = useCallback(
    (ratio: number) => {
      if (unlockedRef.current) return true;
      if (ratio >= UNLOCK_RATIO && attentionDoneRef.current) {
        unlockedRef.current = true;
        setUnlocked(true);
        setProgress(1);
        sound.play('pop');
        onMascotSpeak('You actually read all of that? Impressive. And concerning.');
        return true;
      }
      return false;
    },
    [onMascotSpeak],
  );

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const box = boxRef.current;
      // Once the accept button is unlocked, the upward drift stays off.
      if (
        box &&
        !unlockedRef.current &&
        !attentionOpenRef.current &&
        !completed.current &&
        now - lastUserScroll.current > 400 &&
        box.scrollTop > 0
      ) {
        if (measure() < 0.995) {
          programmatic.current = true;
          box.scrollTop = Math.max(0, box.scrollTop - 38 * driftSpeed * dt);
          setProgress(measure());
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [driftSpeed, measure]);

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    if (programmatic.current) {
      programmatic.current = false;
    } else {
      lastUserScroll.current = performance.now();
    }
    const ratio = measure();
    if (unlockedRef.current) {
      setProgress(1);
    } else if (!latchUnlock(ratio)) {
      setProgress(ratio);
    }
    if (ratio >= 0.5 && !attentionDoneRef.current && !attentionOpenRef.current) {
      attentionOpenRef.current = true;
      setAttentionOpen(true);
      sound.play('pop');
      onTrapTriggered('guilt_popup');
      onMascotSpeak('Quick attention check! Just to make sure you are paying attention to us.');
    }
    void event;
  };

  const answer = (correct: boolean) => {
    if (correct) {
      attentionDoneRef.current = true;
      attentionOpenRef.current = false;
      setAttentionDone(true);
      setAttentionOpen(false);
      setWrong(false);
      lastUserScroll.current = performance.now();
      sound.play('click');
      onTrapTriggered('guilt_popup');
      onMascotSpeak('Correct. You know exactly who you are abandoning.');
      latchUnlock(measure());
      return;
    }
    attentionOpenRef.current = false;
    sound.play('buzzer');
    setWrong(true);
    setAttentionOpen(false);
    const box = boxRef.current;
    if (box) {
      programmatic.current = true;
      box.scrollTop = 0;
    }
    setProgress(0);
    onMascotSpeak('Wrong company! Let us start again from the top, together.');
    window.setTimeout(() => setWrong(false), 2500);
  };

  const accept = () => {
    if (!unlocked || completed.current) return;
    completed.current = true;
    sound.play('stage');
    onComplete({});
  };

  const keep = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    onMascotSpeak('Accepting the offer is so much easier than reading. Great decision!');
  };

  // While the button is locked, the label stays at 99% or below so it never reads 100% beside a disabled button.
  const percent = unlocked ? 100 : Math.min(99, Math.round(Math.min(1, Math.max(0, progress)) * 100));

  return (
    <div className={styles.stage}>
      <div className={s.titleRow}>
        <ScrollText size={22} color="#4F46E5" aria-hidden="true" />
        <h1 className={styles.heading}>Cancellation Terms &amp; Conditions</h1>
      </div>
      <p className={styles.subcopy}>
        Please read all 30 clauses carefully. The accept button unlocks once you have reached the end of the agreement.
      </p>

      <div className={s.offer}>
        <img src={stageArt.coupon} alt="Retention coupon STAY50, 50% off forever" width={200} height={80} />
        <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={keep}>
          Redeem &amp; Stay
        </button>
      </div>

      <div
        ref={boxRef}
        className={s.terms}
        onScroll={onScroll}
        onWheel={() => {
          lastUserScroll.current = performance.now();
        }}
        onTouchMove={() => {
          lastUserScroll.current = performance.now();
        }}
        onKeyDown={() => {
          lastUserScroll.current = performance.now();
        }}
        tabIndex={0}
        role="region"
        aria-label="Cancellation terms and conditions"
      >
        <div className={s.termsHead}>
          <FileText size={16} aria-hidden="true" />
          CloudSynergy Pro — Cancellation Agreement (v47.2)
        </div>
        <ol className={s.clauses}>
          {CLAUSES.map((clause, index) => (
            <li key={clause}>
              <strong>Clause {index + 1}.</strong> {clause}
            </li>
          ))}
        </ol>
        <p className={s.end}>— End of agreement —</p>
      </div>

      <div className={s.progressRow}>
        <div className={s.track} aria-hidden="true">
          <div className={s.fill} style={{ width: `${percent}%` }} />
        </div>
        <span className={`${s.percent} tabular`}>{percent}% read</span>
      </div>

      {wrong && (
        <div className={`${styles.notice} ${styles.noticeError}`} role="alert">
          Incorrect answer. The agreement has been reset to the top.
        </div>
      )}

      <div className={styles.row}>
        <span className={s.legend}>{unlocked ? 'All clauses reviewed.' : 'Scroll to the bottom to continue.'}</span>
        <span className={styles.spacer} />
        <button
          type="button"
          className={`${styles.primary} ${styles.cancelAction}`}
          disabled={!unlocked}
          onClick={accept}
        >
          I Have Read &amp; Accept
        </button>
      </div>

      {attentionOpen && (
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="attention-title">
          <div className={styles.modal}>
            <div className={styles.modalTitle} id="attention-title">
              <AlertTriangle size={20} color="#D97706" aria-hidden="true" />
              Attention Check!
            </div>
            <p className={styles.subcopy}>What is the company name you are trying to abandon?</p>
            <div className={s.options}>
              {OPTIONS.map((option) => (
                <button key={option.label} type="button" className={styles.secondary} onClick={() => answer(option.correct)}>
                  {option.label}
                </button>
              ))}
            </div>
            {attentionDone && null}
          </div>
        </div>
      )}
    </div>
  );
}
