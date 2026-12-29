import type { StageMeta } from '../engine/types';
import Stage01ButtonSwap from './Stage01ButtonSwap';
import Stage02MagneticEvasion from './Stage02MagneticEvasion';
import Stage03GaslightSurvey from './Stage03GaslightSurvey';
import Stage04SupportQueue from './Stage04SupportQueue';
import Stage05PhoneSlider from './Stage05PhoneSlider';
import Stage06HostileTerms from './Stage06HostileTerms';
import Stage07HoldToConfirm from './Stage07HoldToConfirm';
import Stage08RetentionBot from './Stage08RetentionBot';
import Stage09UpsellGravity from './Stage09UpsellGravity';
import Stage10ConsentLabyrinth from './Stage10ConsentLabyrinth';
import Stage11GuiltCaptcha from './Stage11GuiltCaptcha';
import StageGuiltPileup from './StageGuiltPileup';
import StageExitInterview from './StageExitInterview';
import Stage12TearAwayBoss from './Stage12TearAwayBoss';

export const STAGES: readonly StageMeta[] = [
  {
    id: 1,
    key: 'button-swap',
    title: 'The Button Swap',
    goal: 'Cancel Subscription',
    hint: 'The cancel link dodges twice; approach it a third time, or focus it with Tab and press Enter.',
    component: Stage01ButtonSwap,
  },
  {
    id: 2,
    key: 'magnetic-evasion',
    title: 'The Magnetic Evasion',
    goal: 'Cancel Subscription',
    hint: 'Chase the Confirm Cancellation button into a corner, where wall friction stops it, then click it.',
    component: Stage02MagneticEvasion,
  },
  {
    id: 3,
    key: 'gaslight-survey',
    title: 'The Gaslighting Exit Survey',
    goal: 'Cancel Subscription',
    hint: 'Uncheck “AI Positivity Assist” in the small print below, then write 60 honest characters.',
    component: Stage03GaslightSurvey,
  },
  {
    id: 4,
    key: 'support-queue',
    title: 'The Fake Support Queue',
    goal: 'Cancel Subscription',
    hint: 'Click the 4-digit queue number, replace it with 1, and press Enter.',
    component: Stage04SupportQueue,
  },
  {
    id: 5,
    key: 'phone-slider',
    title: 'The Unhinged Phone Verification',
    goal: 'Cancel Subscription',
    hint: 'Click the tiny “keypad” link in the copyright footer to type the code instead.',
    component: Stage05PhoneSlider,
  },
  {
    id: 6,
    key: 'hostile-terms',
    title: 'The Hostile Terms & Conditions',
    goal: 'Cancel Subscription',
    hint: 'Keep scrolling without pausing, answer “CloudSynergy Pro” at the attention check, and reach the bottom.',
    component: Stage06HostileTerms,
  },
  {
    id: 7,
    key: 'hold-to-confirm',
    title: 'The “Hold to Confirm” Endurance Test',
    goal: 'Cancel Subscription',
    hint: 'Ignore every popup and the “Done! Release now!” banner; keep holding until the ring reaches 4.2s.',
    component: Stage07HoldToConfirm,
  },
  {
    id: 8,
    key: 'retention-bot',
    title: 'The Retention Chatbot',
    goal: 'Cancel Subscription',
    hint: 'Click the tiny × hidden in SynergyBot’s avatar in the chat header, or send “/sudo cancel”.',
    component: Stage08RetentionBot,
  },
  {
    id: 9,
    key: 'upsell-gravity',
    title: 'The Upsell Gravity Drop',
    goal: 'Cancel Subscription',
    hint: 'Drag the token down along an edge, steering around the orbiting offers, and drop it into the shredder slot.',
    component: Stage09UpsellGravity,
  },
  {
    id: 10,
    key: 'consent-labyrinth',
    title: 'The Consent & Cookie Labyrinth',
    goal: 'Cancel Subscription',
    hint: 'Click the word “here” in the tiny sentence beneath “Accept All & Stay”.',
    component: Stage10ConsentLabyrinth,
  },
  {
    id: 11,
    key: 'guilt-captcha',
    title: 'The Final Guilt-Trip CAPTCHA',
    goal: 'Cancel Subscription',
    hint: 'Select no images at all and click “Skip / None of these”.',
    component: Stage11GuiltCaptcha,
  },
  {
    id: 12,
    key: 'guilt-pileup',
    title: 'The Guilt-Trip Pileup',
    goal: 'Cancel Subscription',
    hint: 'The close buttons are fake—grab and drag the warning cards out of the way.',
    component: StageGuiltPileup,
  },
  {
    id: 13,
    key: 'exit-interview',
    title: 'The Mandatory Exit Interview',
    goal: 'Cancel Subscription',
    hint: 'Every date is fake—check all the options inside the Timezone dropdown.',
    component: StageExitInterview,
  },
  {
    id: 14,
    key: 'tear-away-boss',
    title: 'The Tear-Away Boss Fight',
    goal: 'Cancel Subscription',
    hint: 'Drag the scissors steadily down the dashed line all the way to the bottom without letting go.',
    component: Stage12TearAwayBoss,
  },
];

export function getStage(id: number): StageMeta {
  const stage = STAGES.find((item) => item.id === id);
  if (!stage) throw new Error(`Unknown stage id: ${id}`);
  return stage;
}

export const STAGE_INTROS: Record<number, string> = {
  1: 'Hi there! Before you go, are you sure you want to give up all this happiness?',
  2: 'Just one quick confirmation. The button is right there. Probably.',
  3: 'We value your feedback! Tell us why, in your own (improved) words.',
  4: 'A specialist will help you cancel. Please hold. And hold. And hold.',
  5: 'For your security, please verify your phone number. Precisely.',
  6: 'Legal stuff! Just a few friendly clauses to read. All thirty of them.',
  7: 'Hold the button if you really mean it. I will wait right here.',
  8: 'SynergyBot would love to chat about all the reasons to stay!',
  9: 'Careful with that token. There are some amazing offers in the way.',
  10: 'Please review your preferences. All of them. Preferably leave them on.',
  11: 'One last check to see if life without us could ever make you happy.',
  12: 'Four pop-ups of pure love! You cannot cancel through sadness!',
  13: 'Every slot is full forever. Surely you can wait until 2029?',
  14: 'Please… please don’t tear it. I’ll do anything. ANYTHING.',
};
