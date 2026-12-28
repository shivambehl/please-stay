import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Headphones, Zap } from 'lucide-react';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';
import s from './Stage04SupportQueue.module.css';

const START_POSITION = 4812;
const TICK_MS = 8000;

export default function Stage04SupportQueue({ onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const [position, setPosition] = useState(START_POSITION);
  const [draft, setDraft] = useState(START_POSITION.toLocaleString('en-US'));
  const [editing, setEditing] = useState(false);
  const [atFront, setAtFront] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const proceedRef = useRef<HTMLButtonElement>(null);
  const completed = useRef(false);

  useEffect(() => {
    if (!atFront) return;
    proceedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [atFront]);

  useEffect(() => {
    if (atFront) return;
    const id = window.setInterval(() => {
      setPosition((value) => {
        const next = Math.max(1, value - 1);
        if (!editing) setDraft(next.toLocaleString('en-US'));
        return next;
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [atFront, editing]);

  const waitMinutes = Math.round((position / START_POSITION) * (6 * 60 + 42));
  const hours = Math.floor(waitMinutes / 60);
  const minutes = waitMinutes % 60;

  const jump = (raw = draft) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits === '1' || digits === '0') {
      setAtFront(true);
      setPosition(1);
      setDraft('1');
      setError(null);
      setEditing(false);
      inputRef.current?.blur();
      sound.play('stage');
      onMascotSpeak('Wait, you are number 1?! That… that cannot be right. Fine. Proceed.');
      return true;
    }
    sound.play('buzzer');
    setError('Queue positions are assigned by our system. Your place in line has been preserved.');
    setDraft(position.toLocaleString('en-US'));
    onMascotSpeak('Nice try! Everyone waits their turn. It builds character.');
    return false;
  };

  const commitDraftOnLeave = () => {
    if (atFront) return;
    const digits = draft.replace(/[^0-9]/g, '');
    if (digits === '1' || digits === '0') {
      jump(draft);
      return;
    }
    setDraft(position.toLocaleString('en-US'));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    jump();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      jump();
    }
  };

  const proceed = () => {
    if (completed.current || !atFront) return;
    completed.current = true;
    sound.play('stage');
    onComplete({});
  };

  const skipQueue = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    onMascotSpeak('Priority support unlocked! You are still in the same queue, but with more enthusiasm.');
  };

  return (
    <div className={styles.stage}>
      <div className={s.agent}>
        <div className={s.agentIcon}>
          <Headphones size={22} aria-hidden="true" />
        </div>
        <div>
          <div className={s.agentTitle}>Cancellation Specialist</div>
          <div className={s.agentStatus}>
            <span className={s.pulse} aria-hidden="true" /> Connecting you to the next available human…
          </div>
        </div>
      </div>

      <h1 className={styles.heading}>A Cancellation Specialist will be right with you.</h1>

      <form className={s.queueCard} onSubmit={onSubmit}>
        <p className={s.queueText}>
          You are currently{' '}
          <span className={s.badgeWrap}>
            <span className={s.hash} aria-hidden="true">
              #
            </span>
            <input
              ref={inputRef}
              className={`${s.queueInput} tabular`}
              value={draft}
              inputMode="numeric"
              enterKeyHint="go"
              autoComplete="off"
              aria-label="Your position in the queue"
              aria-describedby={editing && !atFront ? 'queue-edit-hint' : undefined}
              onFocus={(event) => {
                setEditing(true);
                setDraft(String(position));
                event.currentTarget.select();
              }}
              onBlur={() => {
                setEditing(false);
                commitDraftOnLeave();
              }}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              readOnly={atFront}
              size={Math.max(2, draft.length)}
            />
          </span>{' '}
          in queue.
        </p>
        <p className={s.wait}>
          {atFront ? (
            <strong>You are next! A specialist is ready for you.</strong>
          ) : (
            <>
              Estimated wait: <strong className="tabular">{hours} hours {minutes} minutes</strong>
            </>
          )}
        </p>
        <div className={s.progressTrack} aria-hidden="true">
          <div className={s.progressFill} style={{ width: atFront ? '100%' : `${Math.max(2, 100 - (position / START_POSITION) * 98)}%` }} />
        </div>
        {editing && !atFront && (
          <p className={s.editHint} id="queue-edit-hint">
            Type <strong>1</strong>, then tap <strong>Update place</strong> or Done on your keyboard.
          </p>
        )}
        {editing && !atFront && (
          <button type="submit" className={s.updateBtn}>
            Update place in line
          </button>
        )}
        {error && (
          <p className={`${styles.notice} ${styles.noticeError}`} role="alert">
            {error}
          </p>
        )}
      </form>

      <div className={s.holdMusic}>
        <span className={s.bars} aria-hidden="true">
          <i /><i /><i /><i /><i />
        </span>
        Now playing: &ldquo;Synergy Sunrise (Hold Mix)&rdquo; · on repeat
      </div>

      <div className={styles.row}>
        <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={skipQueue}>
          <Zap size={16} aria-hidden="true" />
          Skip the Queue with Enterprise
        </button>
        <span className={styles.spacer} />
        {atFront && (
          <button
            ref={proceedRef}
            type="button"
            className={`${styles.primary} ${styles.cancelAction} ${s.proceed}`}
            onClick={proceed}
          >
            Proceed to Cancellation
          </button>
        )}
      </div>
    </div>
  );
}
