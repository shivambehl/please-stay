import logo from './brand/logo.svg';
import trustBadges from './brand/trust-badges.svg';
import enterpriseTrophy from './brand/enterprise-trophy.svg';
import cancelledStamp from './brand/cancelled-stamp.svg';

import samCheerful from './mascot/sam-01-cheerful.svg';
import samConcerned from './mascot/sam-02-concerned.svg';
import samSweating from './mascot/sam-03-sweating.svg';
import samPleading from './mascot/sam-04-pleading.svg';
import samUnhinged from './mascot/sam-05-unhinged.svg';
import samDefeated from './mascot/sam-06-defeated.svg';

import captcha01 from './captcha/captcha-01.svg';
import captcha02 from './captcha/captcha-02.svg';
import captcha03 from './captcha/captcha-03.svg';
import captcha04 from './captcha/captcha-04.svg';
import captcha05 from './captcha/captcha-05.svg';
import captcha06 from './captcha/captcha-06.svg';
import captcha07 from './captcha/captcha-07.svg';
import captcha08 from './captcha/captcha-08.svg';
import captcha09 from './captcha/captcha-09.svg';

import shredder from './stages/shredder.svg';
import osShield from './stages/os-shield.svg';
import sadCloud from './stages/sad-cloud.svg';
import coupon from './stages/coupon.svg';

export const brand = { logo, trustBadges, enterpriseTrophy, cancelledStamp };

export type MascotMood = 'cheerful' | 'concerned' | 'sweating' | 'pleading' | 'unhinged' | 'defeated';

export const mascots: Record<MascotMood, string> = {
  cheerful: samCheerful,
  concerned: samConcerned,
  sweating: samSweating,
  pleading: samPleading,
  unhinged: samUnhinged,
  defeated: samDefeated,
};

export const MASCOT_ALT: Record<MascotMood, string> = {
  cheerful: 'Synergy Sam smiling widely and giving a thumbs up',
  concerned: 'Synergy Sam with a raised eyebrow and a forced smile',
  sweating: 'Synergy Sam sweating with a crooked tie',
  pleading: 'Synergy Sam with puppy eyes holding a 50% off sign',
  unhinged: 'Synergy Sam frantic with spiral eyes and a crooked headset',
  defeated: 'Synergy Sam defeated, waving a tiny white flag',
};

/** Maps a campaign stage id (1–14) to Synergy Sam's emotional state. */
export function moodForStage(stageId: number, finished = false): MascotMood {
  if (finished) return 'defeated';
  if (stageId <= 2) return 'cheerful';
  if (stageId <= 5) return 'concerned';
  if (stageId <= 8) return 'sweating';
  if (stageId <= 11) return 'pleading';
  return 'unhinged';
}

export const captchaImages: { src: string; alt: string; guilt: string }[] = [
  { src: captcha01, alt: 'Smartphone screen at 1% battery showing Low Power', guilt: 'Really? Alone with a phone at 1%?' },
  { src: captcha02, alt: 'Empty spreadsheet titled Q4_FINAL_v9.xlsx', guilt: 'An empty Q4 spreadsheet makes you happy?' },
  { src: captcha03, alt: 'Dark modal with a loading spinner stuck at 99%', guilt: 'Stuck at 99% forever. Sounds joyful.' },
  { src: captcha04, alt: 'Monday calendar filled with Quick Sync meetings', guilt: 'Six Quick Syncs on a Monday. Blissful.' },
  { src: captcha05, alt: 'Empty coffee mug beside a dried coffee ring stain', guilt: 'Cold coffee and a stain ring. Lovely.' },
  { src: captcha06, alt: 'Crossed-out Wi-Fi symbol labelled No Internet', guilt: 'No internet? You would be lost without us.' },
  { src: captcha07, alt: 'Envelope buried under a 9,999+ unread badge', guilt: '9,999 unread emails. Pure happiness.' },
  { src: captcha08, alt: 'Video call window with one muted participant', guilt: 'Alone on a muted call. Thriving, clearly.' },
  { src: captcha09, alt: 'Office window with a dark cloud and rain', guilt: 'Grey rain outside the office window. Cheerful.' },
];

export const stageArt = { shredder, osShield, sadCloud, coupon };
