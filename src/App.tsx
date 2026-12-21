import AppShell from './components/AppShell';
import TopBar from './components/TopBar';
import MascotPanel from './components/MascotPanel';
import AccidentalUpgradeToast from './components/AccidentalUpgradeToast';
import HintButton from './components/HintButton';
import { sound } from './engine/sound';

export default function App() {
  return (
    <AppShell
      stageLabel="Stage 1 of 12"
      accidentalUpgrades={0}
      stressLevel={0}
      topBar={
        <TopBar
          elapsedMs={0}
          stageIndex={0}
          totalStages={12}
          accidentalUpgrades={0}
          muted={sound.isMuted()}
          onToggleMute={() => sound.toggleMute()}
          mode="campaign"
          timerRunning={false}
        />
      }
      mascot={<MascotPanel mood="cheerful" line="Welcome back! Your subscription is thriving." lineKey={0} />}
    >
      <h1 style={{ fontSize: 24 }}>Cancel Subscription</h1>
      <HintButton visible revealed={false} hint="Preview" onReveal={() => undefined} />
      <AccidentalUpgradeToast toasts={[]} />
    </AppShell>
  );
}
