import { brand } from '../assets';
import { formatRupees, getPlanTier } from '../engine/telemetry';
import styles from './AccidentalUpgradeToast.module.css';

export interface UpgradeToast {
  id: number;
  upgrades: number;
}

interface AccidentalUpgradeToastProps {
  toasts: UpgradeToast[];
}

const CONFETTI_COLORS = ['#4F46E5', '#059669', '#F59E0B', '#E11D48', '#0EA5E9'];

export default function AccidentalUpgradeToast({ toasts }: AccidentalUpgradeToastProps) {
  return (
    <div className={styles.stack} aria-live="assertive" aria-atomic="false">
      {toasts.map((toast) => {
        const plan = getPlanTier(toast.upgrades);
        return (
          <div key={toast.id} className={styles.toast} role="status">
            {CONFETTI_COLORS.map((color, i) => (
              <span
                key={color}
                className={styles.confetti}
                style={{ left: `${18 + i * 16}%`, background: color, animationDelay: `${i * 60}ms` }}
                aria-hidden="true"
              />
            ))}
            <img src={brand.enterpriseTrophy} alt="" width={52} height={52} />
            <div>
              <div className={styles.title}>Congratulations! Upgrade confirmed</div>
              <div className={styles.detail}>
                You are now on <strong>{plan.name}</strong> at{' '}
                <span className={styles.price}>{formatRupees(plan.price)}/mo</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
