import { MASCOT_ALT, mascots, type MascotMood } from '../assets';
import styles from './MascotPanel.module.css';

interface MascotPanelProps {
  mood: MascotMood;
  line: string;
  lineKey: number;
}

export default function MascotPanel({ mood, line, lineKey }: MascotPanelProps) {
  return (
    <aside className={styles.panel} aria-label="Synergy Sam, your customer happiness guide">
      <div className={styles.bubble} key={lineKey} aria-live="polite">
        {line}
      </div>
      <div className={styles.portrait}>
        <span className={styles.aura} aria-hidden="true" />
        <img src={mascots[mood]} alt={MASCOT_ALT[mood]} width={200} height={200} draggable={false} />
      </div>
      <div className={styles.name}>
        <span className={styles.statusDot} aria-hidden="true" />
        Synergy Sam · Customer Happiness
      </div>
    </aside>
  );
}
