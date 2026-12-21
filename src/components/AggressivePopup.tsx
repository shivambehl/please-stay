import { X } from 'lucide-react';
import { stageArt } from '../assets';
import styles from './AggressivePopup.module.css';

interface AggressivePopupProps {
  onDismiss: () => void;
  onClaim: () => void;
}

export default function AggressivePopup({ onDismiss, onClaim }: AggressivePopupProps) {
  return (
    <div className={styles.popup} role="alertdialog" aria-label="Limited offer">
      <img src={stageArt.coupon} alt="" width={96} height={38} />
      <div className={styles.text}>
        <span>WAIT! 5% OFF!</span>
        <button type="button" className={styles.claim} onClick={onClaim}>
          Claim &amp; Stay
        </button>
      </div>
      <button type="button" className={styles.close} onClick={onDismiss} aria-label="Dismiss offer">
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
