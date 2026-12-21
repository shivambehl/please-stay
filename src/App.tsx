import { useState } from 'react';
import AppShell from './components/AppShell';
import TopBar from './components/TopBar';
import MascotPanel from './components/MascotPanel';
import AccidentalUpgradeToast from './components/AccidentalUpgradeToast';
import HintButton from './components/HintButton';
import { STAGES, STAGE_INTROS } from './stages';
import { moodForStage } from './assets';
import { sound } from './engine/sound';

export default function App() {
  const initial = Number(new URLSearchParams(window.location.search).get('stage') ?? '1');
  const [index, setIndex] = useState(Math.min(Math.max(initial, 1), STAGES.length) - 1);
  const [line, setLine] = useState<string | null>(null);
  const [lineKey, setLineKey] = useState(0);
  const [upgrades, setUpgrades] = useState(0);
  const stage = STAGES[index] ?? STAGES[0]!;
  const Stage = stage.component;

  return (
    <AppShell
      stageLabel={`Stage ${index + 1} of 12`}
      accidentalUpgrades={upgrades}
      stressLevel={index / 11}
      topBar={
        <TopBar
          elapsedMs={0}
          stageIndex={index}
          totalStages={12}
          accidentalUpgrades={upgrades}
          muted={sound.isMuted()}
          onToggleMute={() => sound.toggleMute()}
          mode="campaign"
          timerRunning={false}
        />
      }
      mascot={
        <MascotPanel mood={moodForStage(stage.id)} line={line ?? STAGE_INTROS[stage.id] ?? ''} lineKey={lineKey} />
      }
    >
      <Stage
        key={index}
        stageNumber={index + 1}
        totalStages={12}
        dailyModifier={null}
        onComplete={() => {
          setLine(null);
          setIndex((i) => (i + 1) % STAGES.length);
        }}
        onTrapTriggered={(type) => {
          if (type === 'upgrade') setUpgrades((u) => u + 1);
        }}
        onMascotSpeak={(next) => {
          setLine(next);
          setLineKey((k) => k + 1);
        }}
      />
      <HintButton visible revealed={false} hint={stage.hint} onReveal={() => undefined} />
      <AccidentalUpgradeToast toasts={[]} />
    </AppShell>
  );
}
