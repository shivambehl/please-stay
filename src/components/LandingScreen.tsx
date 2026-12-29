import { CalendarDays, Timer, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { brand, mascots } from '../assets';
import {
  CAMPAIGN_STAGE_COUNT,
  DAILY_MODIFIER_DESCRIPTIONS,
  DAILY_MODIFIER_LABELS,
  getDailyConfig,
  localDateString,
} from '../engine/prng';
import { formatTime, loadPersonalBest } from '../engine/telemetry';
import type { RunMode } from '../engine/types';
import styles from './LandingScreen.module.css';

interface LandingScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onStart: (mode: RunMode) => void;
}

export default function LandingScreen({ muted, onToggleMute, onStart }: LandingScreenProps) {
  const today = localDateString();
  const daily = getDailyConfig(today);
  const campaignBest = loadPersonalBest('campaign');
  const dailyBest = loadPersonalBest('daily', today);

  return (
    <div className={styles.page}>
      <nav className={styles.nav}>
        <img src={brand.logo} alt="CloudSynergy Pro" width={120} height={32} />
        <div className={styles.navLinks}>
          <span>Pricing</span>
          <span>Synergy AI</span>
          <span>Account &amp; Billing</span>
          <button
            type="button"
            className={styles.mute}
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            aria-pressed={muted}
          >
            {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <main className={styles.main}>
        <section>
          <span className={styles.pill}>
            <Zap size={14} aria-hidden="true" /> A dark-pattern speedrun
          </span>
          <h1 className={styles.title}>
            Please <span>Stay</span>
          </h1>
          <p className={styles.lead}>
            Your only goal: cancel a fictional <strong>₹999/month CloudSynergy Pro</strong> subscription. Synergy Sam and
            {CAMPAIGN_STAGE_COUNT} layers of retention tricks would really prefer that you didn&apos;t. Beat the clock.
          </p>

          <div className={styles.modes}>
            <button type="button" className={`${styles.mode} ${styles.modePrimary}`} onClick={() => onStart('campaign')}>
              <span className={styles.modeIcon}>
                <Timer size={20} aria-hidden="true" />
              </span>
              <span className={styles.modeTitle}>Start Speedrun</span>
              <span className={styles.modeText}>
                The full {CAMPAIGN_STAGE_COUNT}-stage cancellation campaign. Every dark pattern, in order.
              </span>
              <span className={styles.modeMeta}>
                <span className={styles.tag}>{CAMPAIGN_STAGE_COUNT} stages</span>
                <span className={styles.tag}>
                  <Trophy size={10} aria-hidden="true" /> Best: {campaignBest ? formatTime(campaignBest.finalScoreMs) : '—'}
                </span>
              </span>
            </button>

            <button type="button" className={styles.mode} onClick={() => onStart('daily')}>
              <span className={styles.modeIcon}>
                <CalendarDays size={20} aria-hidden="true" />
              </span>
              <span className={styles.modeTitle}>Daily Gauntlet</span>
              <span className={styles.modeText}>
                {DAILY_MODIFIER_DESCRIPTIONS[daily.modifier]} Same run for every player today.
              </span>
              <span className={styles.modeMeta}>
                <span className={styles.tag}>{today}</span>
                <span className={`${styles.tag} ${styles.modifier}`}>{DAILY_MODIFIER_LABELS[daily.modifier]}</span>
                <span className={styles.tag}>Best: {dailyBest ? formatTime(dailyBest.finalScoreMs) : '—'}</span>
              </span>
            </button>
          </div>
          <p className={styles.fine}>
            Works offline · No account needed · Stuck on a stage? A hint appears after 25 seconds.
          </p>
        </section>

        <aside className={styles.art} aria-label="Synergy Sam welcomes you">
          <div className={styles.bubble}>Welcome back! You weren&apos;t thinking of leaving… were you?</div>
          <img className={styles.sam} src={mascots.cheerful} alt="Synergy Sam smiling and giving a thumbs up" width={200} height={200} />
          <div className={styles.bill}>
            <span>Current plan · CloudSynergy Pro</span>
            <strong>₹999/mo</strong>
          </div>
          <img className={styles.badges} src={brand.trustBadges} alt="SOC-999 Certified and 0% Churn Award" width={360} height={44} />
        </aside>
      </main>

      <footer className={styles.footer}>
        <p>Please Stay is a parody. CloudSynergy Pro is fictional. No real subscriptions were harmed.</p>
        <p className={styles.credit}>
          Built by{' '}
          <a href="https://x.com/shivambehl_" target="_blank" rel="noopener noreferrer">
            @shivambehl_
          </a>
        </p>
      </footer>
    </div>
  );
}
