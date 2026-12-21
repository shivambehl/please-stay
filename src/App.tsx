import { useState } from 'react';
import AppShell from './components/AppShell';
import TopBar from './components/TopBar';
import MascotPanel from './components/MascotPanel';
import AccidentalUpgradeToast from './components/AccidentalUpgradeToast';
import HintButton from './components/HintButton';
import Stage01ButtonSwap from './stages/Stage01ButtonSwap';
import Stage02MagneticEvasion from './stages/Stage02MagneticEvasion';
import Stage03GaslightSurvey from './stages/Stage03GaslightSurvey';
import Stage04SupportQueue from './stages/Stage04SupportQueue';
import Stage05PhoneSlider from './stages/Stage05PhoneSlider';
import Stage06HostileTerms from './stages/Stage06HostileTerms';
import { moodForStage } from './assets';
import { sound } from './engine/sound';

const STAGES = [
  Stage01ButtonSwap,
  Stage02MagneticEvasion,
  Stage03GaslightSurvey,
  Stage04SupportQueue,
  Stage05PhoneSlider,
  Stage06HostileTerms,
];

export default function App() {
  const initial = Number(new URLSearchParams(window.location.search).get('stage') ?? '1');
  const [index, setIndex] = useState(Math.min(Math.max(initial, 1), STAGES.length) - 1);
  const [line, setLine] = useState('Welcome back! Your subscription is thriving.');
  const [lineKey, setLineKey] = useState(0);
  const [upgrades, setUpgrades] = useState(0);
  const Stage = STAGES[index] ?? Stage01ButtonSwap;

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
      mascot={<MascotPanel mood={moodForStage(index + 1)} line={line} lineKey={lineKey} />}
    >
      <Stage
        key={index}
        stageNumber={index + 1}
        totalStages={12}
        dailyModifier={null}
        onComplete={() => setIndex((i) => (i + 1) % STAGES.length)}
        onTrapTriggered={(type) => {
          if (type === 'upgrade') setUpgrades((u) => u + 1);
        }}
        onMascotSpeak={(next) => {
          setLine(next);
          setLineKey((k) => k + 1);
        }}
      />
      <HintButton visible revealed={false} hint="Preview" onReveal={() => undefined} />
      <AccidentalUpgradeToast toasts={[]} />
    </AppShell>
  );
}
