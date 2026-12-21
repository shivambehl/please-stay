import type { ReactNode } from 'react';
import { CreditCard, LayoutDashboard, Sparkles, Target, Users } from 'lucide-react';
import { brand } from '../assets';
import { formatRupees, getPlanTier } from '../engine/telemetry';
import styles from './AppShell.module.css';

interface AppShellProps {
  topBar: ReactNode;
  mascot: ReactNode;
  children: ReactNode;
  stageLabel: string;
  accidentalUpgrades: number;
  stressLevel: number;
  showBadges?: boolean;
}

const NAV_ITEMS = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Synergy AI', icon: Sparkles },
  { label: 'Team Velocity', icon: Users },
  { label: 'Billing & Plans', icon: CreditCard, active: true },
];

export default function AppShell({
  topBar,
  mascot,
  children,
  stageLabel,
  accidentalUpgrades,
  stressLevel,
  showBadges = true,
}: AppShellProps) {
  const plan = getPlanTier(accidentalUpgrades);

  return (
    <div className={styles.shell} style={{ ['--stress-level' as string]: stressLevel.toFixed(3) }}>
      <aside className={styles.sidebar} aria-label="CloudSynergy navigation">
        <div className={styles.logo}>
          <img src={brand.logo} alt="CloudSynergy Pro" width={120} height={32} />
        </div>
        <nav aria-label="Workspace">
          <div className={styles.navLabel}>Workspace</div>
          <ul className={styles.nav}>
            {NAV_ITEMS.map(({ label, icon: Icon, active }) => (
              <li
                key={label}
                className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={17} strokeWidth={2} aria-hidden="true" />
                <span>{label}</span>
                {active && <span className={styles.activeTag}>Active</span>}
              </li>
            ))}
          </ul>
        </nav>
        <div
          key={accidentalUpgrades}
          className={`${styles.planCard} ${accidentalUpgrades > 0 ? `${styles.planCardUpgraded} ${styles.planBump}` : ''}`}
          aria-live="polite"
        >
          <div className={styles.planEyebrow}>Current Plan</div>
          <div className={styles.planName}>{plan.name}</div>
          <div className={styles.planPrice}>
            {formatRupees(plan.price)}
            <span>/mo</span>
          </div>
          <div className={styles.planStatus}>
            <span className={styles.planDot} aria-hidden="true" />
            Auto-renew enabled
          </div>
        </div>
        <div className={styles.sidebarFooter}>© 2026 CloudSynergy Inc. All subscriptions reserved. Forever.</div>
      </aside>

      <div className={styles.main}>
        <div className={styles.mobileStrip} aria-label="Current plan">
          <img className={styles.mobileLogo} src={brand.logo} alt="CloudSynergy Pro" />
          <div className={styles.mobileNav}>
            {NAV_ITEMS.map(({ label, active }) => (
              <span key={label} className={`${styles.mobileChip} ${active ? styles.mobileChipActive : ''}`}>
                {label}
              </span>
            ))}
          </div>
          <div className={styles.mobilePlan} key={accidentalUpgrades}>
            {plan.name} {formatRupees(plan.price)}/mo
          </div>
        </div>
        {topBar}
        <div className={styles.body}>
          <div className={styles.stageColumn}>
            <section className={styles.card} aria-label="Cancellation request">
              <header className={styles.cardHeader}>
                <span className={styles.goal}>
                  <Target size={14} aria-hidden="true" />
                  Goal: Cancel Subscription
                </span>
                <span className={styles.stageTag}>{stageLabel}</span>
              </header>
              {children}
            </section>
            {showBadges && (
              <div className={styles.badges}>
                <img src={brand.trustBadges} alt="SOC-999 Certified and 0% Churn Award" width={360} height={44} />
              </div>
            )}
          </div>
          <div className={styles.mascotSlot}>{mascot}</div>
        </div>
      </div>
    </div>
  );
}
