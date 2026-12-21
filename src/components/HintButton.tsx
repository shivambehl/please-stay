import { Lightbulb } from 'lucide-react';
import styles from './HintButton.module.css';

interface HintButtonProps {
  visible: boolean;
  revealed: boolean;
  hint: string;
  onReveal: () => void;
}

export const HINT_DELAY_MS = 25_000;

export default function HintButton({ visible, revealed, hint, onReveal }: HintButtonProps) {
  if (!visible && !revealed) return null;
  return (
    <div className={styles.wrap}>
      {revealed ? (
        <div className={styles.hint} role="note">
          <Lightbulb size={16} aria-hidden="true" />
          <span>
            <strong>Hint:</strong> {hint}
          </span>
          <span className={styles.penalty}>+10s</span>
        </div>
      ) : (
        <button type="button" className={styles.button} onClick={onReveal}>
          <Lightbulb size={14} aria-hidden="true" />
          Stuck? Reveal Hint (+10s)
        </button>
      )}
    </div>
  );
}
