import { useCallback, useEffect, useRef, useState } from 'react';
import AppShell from './components/AppShell';
import TopBar from './components/TopBar';
import MascotPanel from './components/MascotPanel';
import AccidentalUpgradeToast, { type UpgradeToast } from './components/AccidentalUpgradeToast';
import HintButton, { HINT_DELAY_MS } from './components/HintButton';
import ReceiptModal from './components/ReceiptModal';
import LandingScreen from './components/LandingScreen';
import AggressivePopup from './components/AggressivePopup';
import { STAGES, STAGE_INTROS, getStage } from './stages';
import { moodForStage } from './assets';
import { sound } from './engine/sound';
import { CAMPAIGN_STAGE_COUNT, DAILY_MODIFIER_LABELS, getDailyConfig, localDateString } from './engine/prng';
import { createTelemetry, resolveOutcome, savePersonalBest } from './engine/telemetry';
import type { DailyModifier, RunMode, RunTelemetry, StageOutcome, TrapType } from './engine/types';

type Screen = 'landing' | 'playing' | 'finished';

interface RunState {
  id: number;
  mode: RunMode;
  date: string;
  stageIds: number[];
  modifier: DailyModifier | null;
}

interface StageFlags {
  baited: boolean;
  hintUsed: boolean;
}

const TOAST_MS = 1400;

function createRun(mode: RunMode): RunState {
  const date = localDateString();
  if (mode === 'daily') {
    const config = getDailyConfig(date);
    return { id: Date.now(), mode, date, stageIds: config.stageIds, modifier: config.modifier };
  }
  return {
    id: Date.now(),
    mode,
    date,
    stageIds: Array.from({ length: CAMPAIGN_STAGE_COUNT }, (_, i) => i + 1),
    modifier: null,
  };
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('landing');
  const [run, setRun] = useState<RunState | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [upgrades, setUpgrades] = useState(0);
  const [toasts, setToasts] = useState<UpgradeToast[]>([]);
  const [mascotLine, setMascotLine] = useState('');
  const [lineKey, setLineKey] = useState(0);
  const [hintVisible, setHintVisible] = useState(false);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [result, setResult] = useState<RunTelemetry | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [popupVisible, setPopupVisible] = useState(false);

  const startTime = useRef(0);
  const stageStart = useRef(0);
  const splits = useRef<number[]>([]);
  const outcomes = useRef<StageOutcome[]>([]);
  const flags = useRef<StageFlags>({ baited: false, hintUsed: false });
  const upgradesRef = useRef(0);
  const guiltRef = useRef(0);
  const hintsRef = useRef(0);
  const distancePx = useRef(0);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  const stageDone = useRef(false);
  const toastId = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => sound.subscribe(setMuted), []);

  useEffect(
    () => () => {
      timers.current.forEach((id) => window.clearTimeout(id));
    },
    [],
  );

  const speak = useCallback((line: string) => {
    setMascotLine(line);
    setLineKey((k) => k + 1);
  }, []);

  // Live timer
  useEffect(() => {
    if (screen !== 'playing') return;
    let frame = 0;
    const loop = () => {
      setElapsedMs(performance.now() - startTime.current);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [screen, run?.id]);

  // Pointer distance
  useEffect(() => {
    if (screen !== 'playing') return;
    const onMove = (event: PointerEvent) => {
      const previous = lastPointer.current;
      if (previous) {
        const d = Math.hypot(event.clientX - previous.x, event.clientY - previous.y);
        if (d < 400) distancePx.current += d;
      }
      lastPointer.current = { x: event.clientX, y: event.clientY };
    };
    const onEnd = () => {
      lastPointer.current = null;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onEnd, { passive: true });
    window.addEventListener('pointercancel', onEnd, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [screen]);

  // Hint safety net
  useEffect(() => {
    if (screen !== 'playing') return;
    setHintVisible(false);
    setHintRevealed(false);
    const id = window.setTimeout(() => setHintVisible(true), HINT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [screen, stageIndex, run?.id]);

  // Aggressive popups daily modifier
  useEffect(() => {
    if (screen !== 'playing' || run?.modifier !== 'aggressive_popups') {
      setPopupVisible(false);
      return;
    }
    setPopupVisible(false);
    const first = window.setTimeout(() => {
      setPopupVisible(true);
      sound.play('pop');
    }, 3500);
    const repeat = window.setInterval(() => {
      setPopupVisible((visible) => {
        if (!visible) sound.play('pop');
        return true;
      });
    }, 11000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(repeat);
    };
  }, [screen, stageIndex, run?.id, run?.modifier]);

  // Ask before leaving only while a Campaign or Daily run is in progress.
  // The Landing screen and the Receipt modal leave the page without a prompt.
  useEffect(() => {
    if (screen !== 'playing' || !run) return;
    const confirmLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', confirmLeave);
    return () => window.removeEventListener('beforeunload', confirmLeave);
  }, [screen, run]);

  // Unlock audio on first interaction
  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const startRun = useCallback(
    (mode: RunMode) => {
      sound.unlock();
      sound.play('click');
      const next = createRun(mode);
      splits.current = [];
      outcomes.current = [];
      flags.current = { baited: false, hintUsed: false };
      upgradesRef.current = 0;
      guiltRef.current = 0;
      hintsRef.current = 0;
      distancePx.current = 0;
      lastPointer.current = null;
      stageDone.current = false;
      const now = performance.now();
      startTime.current = now;
      stageStart.current = now;
      setUpgrades(0);
      setToasts([]);
      setStageIndex(0);
      setElapsedMs(0);
      setResult(null);
      setNewBest(false);
      setRun(next);
      setScreen('playing');
      setMascotLine(STAGE_INTROS[next.stageIds[0] ?? 1] ?? '');
      setLineKey((k) => k + 1);
      window.scrollTo({ top: 0 });
    },
    [],
  );

  const handleTrap = useCallback(
    (type: TrapType) => {
      if (type === 'upgrade') {
        upgradesRef.current += 1;
        flags.current.baited = true;
        setUpgrades(upgradesRef.current);
        toastId.current += 1;
        const id = toastId.current;
        const count = upgradesRef.current;
        setToasts((prev) => [...prev.slice(-2), { id, upgrades: count }]);
        const timer = window.setTimeout(() => {
          setToasts((prev) => prev.filter((toast) => toast.id !== id));
        }, TOAST_MS);
        timers.current.push(timer);
      } else if (type === 'guilt_popup') {
        guiltRef.current += 1;
      }
    },
    [],
  );

  const handleComplete = useCallback(
    (completion: { usedSecretSkip?: boolean }) => {
      if (!run || stageDone.current || screen !== 'playing') return;
      stageDone.current = true;
      const now = performance.now();
      splits.current.push(now - stageStart.current);
      outcomes.current.push(
        resolveOutcome({
          usedSecretSkip: Boolean(completion.usedSecretSkip),
          hintUsed: flags.current.hintUsed,
          baited: flags.current.baited,
        }),
      );

      const nextIndex = stageIndex + 1;
      if (nextIndex >= run.stageIds.length) {
        const finalElapsed = now - startTime.current;
        setElapsedMs(finalElapsed);
        const telemetry = createTelemetry({
          mode: run.mode,
          date: run.date,
          dailyModifier: run.modifier,
          elapsedMs: finalElapsed,
          stageSplitsMs: [...splits.current],
          stageIds: [...run.stageIds],
          stageOutcomes: [...outcomes.current],
          accidentalUpgrades: upgradesRef.current,
          guiltPopupsDismissed: guiltRef.current,
          mouseDistancePx: distancePx.current,
          hintsUsed: hintsRef.current,
          totalStages: run.stageIds.length,
        });
        setNewBest(savePersonalBest(telemetry));
        setResult(telemetry);
        setScreen('finished');
        setPopupVisible(false);
        window.setTimeout(() => sound.play('victory'), 900);
        return;
      }

      flags.current = { baited: false, hintUsed: false };
      stageStart.current = performance.now();
      stageDone.current = false;
      setStageIndex(nextIndex);
      setMascotLine(STAGE_INTROS[run.stageIds[nextIndex] ?? 1] ?? '');
      setLineKey((k) => k + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [run, screen, stageIndex],
  );

  const revealHint = () => {
    if (hintRevealed) return;
    hintsRef.current += 1;
    flags.current.hintUsed = true;
    setHintRevealed(true);
    sound.play('pop');
    speak('A hint? Adding ten seconds to your time. I knew you needed us.');
  };

  const toggleMute = () => {
    sound.toggleMute();
  };

  if (screen === 'landing' || !run) {
    return <LandingScreen muted={muted} onToggleMute={toggleMute} onStart={startRun} />;
  }

  const total = run.stageIds.length;
  const stageId = run.stageIds[Math.min(stageIndex, total - 1)] ?? 1;
  const stage = getStage(stageId);
  const Stage = stage.component;
  const finished = screen === 'finished';
  const stressLevel = finished ? 1 : total > 1 ? stageIndex / (total - 1) : 0;
  const tinyScale = run.modifier === 'tiny_targets' ? 0.85 : 1;
  const modeLabel = run.mode === 'daily' ? `Daily · ${DAILY_MODIFIER_LABELS[run.modifier ?? 'double_drift']}` : '';

  return (
    <div style={{ ['--target-scale' as string]: tinyScale }}>
      <AppShell
        stageLabel={`Stage ${Math.min(stageIndex + 1, total)} of ${total}${modeLabel ? ` · ${modeLabel}` : ''}`}
        accidentalUpgrades={upgrades}
        stressLevel={stressLevel}
        topBar={
          <TopBar
            elapsedMs={result ? result.finalScoreMs : elapsedMs}
            stageIndex={finished ? total : stageIndex}
            totalStages={total}
            accidentalUpgrades={upgrades}
            muted={muted}
            onToggleMute={toggleMute}
            mode={run.mode}
            timerRunning={!finished}
          />
        }
        mascot={
          <MascotPanel
            mood={moodForStage(stageId, finished)}
            line={finished ? 'Fine. You win. I’ll just… be here. Waiting. Forever.' : mascotLine || STAGE_INTROS[stageId] || ''}
            lineKey={lineKey}
          />
        }
      >
        <div key={`${run.id}-${stageIndex}`} style={{ display: 'contents' }}>
          {finished ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <h1 style={{ fontSize: 24, fontWeight: 800 }}>Subscription cancelled</h1>
              <p style={{ marginTop: 8, color: 'var(--text-secondary)' }}>
                Your CloudSynergy Pro plan has been cancelled. Your receipt is ready.
              </p>
            </div>
          ) : (
            <Stage
              stageNumber={stageIndex + 1}
              totalStages={total}
              dailyModifier={run.modifier}
              onComplete={handleComplete}
              onTrapTriggered={handleTrap}
              onMascotSpeak={speak}
            />
          )}
        </div>
        {!finished && (
          <HintButton visible={hintVisible} revealed={hintRevealed} hint={stage.hint} onReveal={revealHint} />
        )}
      </AppShell>

      <AccidentalUpgradeToast toasts={toasts} />

      {popupVisible && !finished && (
        <AggressivePopup
          onDismiss={() => {
            setPopupVisible(false);
            guiltRef.current += 1;
            sound.play('dismiss');
          }}
          onClaim={() => {
            setPopupVisible(false);
            sound.play('jingle');
            handleTrap('upgrade');
            speak('5% off claimed! Your subscription appreciates your loyalty.');
          }}
        />
      )}

      {finished && result && (
        <ReceiptModal
          telemetry={result}
          newBest={newBest}
          onReplay={() => startRun(run.mode)}
          onDaily={() => startRun('daily')}
          onHome={() => {
            setScreen('landing');
            setRun(null);
            setResult(null);
          }}
        />
      )}
    </div>
  );
}

export { STAGES };
