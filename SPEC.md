# Please Stay — Game Specification (`SPEC.md`)

## 1. Product Overview
**Please Stay** is a client-side dark-pattern speedrun game where the player’s sole goal is to cancel a fictional **₹999/month SaaS subscription** (*CloudSynergy Pro*).

- **Target Platform:** Static Web App deployed on GitHub Pages (zero backend, zero external API calls, works 100% offline after load).
- **Devices:** Fully playable on desktop (mouse + keyboard) and mobile touchscreens (responsive down to `375px` width).
- **Viral Hooks:**
  1. **Live Speedrun Timer** (`MM:SS.cc`) with per-stage splits.
  2. **Progressive Mascot Meltdown:** "Synergy Sam" shifts across 6 consistent geometric vector expressions from cheerful to defeated.
  3. **Downloadable Thermal Receipt PNG:** Rendered client-side on HTML5 Canvas (`2×` DPR) with custom fonts, barcode, rank, final time, and tracked telemetry.
  4. **One-Click Spoiler-Free Share:** Copies an emoji stage-grid + time + rank to clipboard.
  5. **Daily Gauntlet Mode:** Deterministic `YYYY-MM-DD` seeded 5-stage sprint with a daily modifier.

---

## 2. Tech Stack & Architecture
- **Core:** Vite + React 18 + TypeScript (strict mode enabled).
- **Icons:** `lucide-react` for all standard SaaS UI icons (sidebar, locks, audio, hints, warnings, modals).
- **Styling:** CSS Modules + global design tokens (`src/styles/tokens.css`). No MUI/Chakra/Tailwind bloat.
- **Fonts:** Bundled offline via `@fontsource/plus-jakarta-sans` (400, 600, 700, 800) and `@fontsource/jetbrains-mono` (400, 600, 700) so UI and HTML5 Canvas exports match identically.
- **Physics & Graphics:** Pure HTML5 Canvas 2D (no Fabric.js, Matter.js, or PixiJS).
- **Audio:** Procedural Web Audio API synthesizer (`src/engine/sound.ts`) with persistent Mute/Unmute toggle. Zero external audio files.
- **Testing:** Vitest + `@testing-library/react`. Package scripts MUST include:
  - `"typecheck": "tsc --noEmit"`
  - `"test": "vitest run"` (non-watch mode so CI and autonomous verification never hang)
- **Static Deployment:** `base: './'` in `vite.config.ts`, `public/.nojekyll`, `dist/404.html` copy, and `.github/workflows/deploy.yml` for GitHub Pages.

### Directory Structure
```text
/
├── .github/workflows/deploy.yml
├── public/
│   ├── .nojekyll
│   └── favicon.svg
├── src/
│   ├── assets/
│   │   ├── brand/                 # logo.svg, trust-badges.svg, enterprise-trophy.svg, cancelled-stamp.svg
│   │   ├── mascot/                # sam-01-cheerful.svg .. sam-06-defeated.svg
│   │   ├── captcha/               # captcha-01.svg .. captcha-09.svg
│   │   └── stages/                # shredder.svg, os-shield.svg, sad-cloud.svg, coupon.svg
│   ├── components/
│   │   ├── AppShell.tsx
│   │   ├── TopBar.tsx
│   │   ├── MascotPanel.tsx
│   │   ├── AccidentalUpgradeToast.tsx
│   │   ├── HintButton.tsx
│   │   ├── LandingScreen.tsx
│   │   └── ReceiptModal.tsx
│   ├── engine/
│   │   ├── types.ts
│   │   ├── prng.ts
│   │   ├── sound.ts
│   │   ├── telemetry.ts
│   │   └── receiptRenderer.ts
│   ├── stages/
│   │   ├── index.ts
│   │   ├── Stage01ButtonSwap.tsx
│   │   ├── Stage02MagneticEvasion.tsx
│   │   ├── Stage03GaslightSurvey.tsx
│   │   ├── Stage04SupportQueue.tsx
│   │   ├── Stage05PhoneSlider.tsx
│   │   ├── Stage06HostileTerms.tsx
│   │   ├── Stage07HoldToConfirm.tsx
│   │   ├── Stage08RetentionBot.tsx
│   │   ├── Stage09UpsellGravity.tsx
│   │   ├── Stage10ConsentLabyrinth.tsx
│   │   ├── Stage11GuiltCaptcha.tsx
│   │   └── Stage12TearAwayBoss.tsx
│   ├── styles/
│   │   ├── tokens.css
│   │   └── global.css
│   ├── App.tsx
│   └── main.tsx
└── SPEC.md
```

---

## 3. Consistent Design Language ("Corporate Utopia → Panic Mode")

Every stage renders inside the same polished B2B SaaS billing portal (`CloudSynergy Pro — Account & Billing`).

### Colour Tokens (`src/styles/tokens.css`)
- `--bg-app`: `#F6F8FC`
- `--bg-surface`: `#FFFFFF`
- `--bg-sidebar`: `#0F172A`
- `--border-subtle`: `#E2E8F0`
- `--text-primary`: `#0F172A`
- `--text-secondary`: `#475569`
- `--text-deceptive`: `#94A3B8` (real cancel links/buttons)
- `--brand-primary`: `#4F46E5`
- `--keep-plan`: `#059669` (inviting green for "Keep My Happiness" / upgrade traps)
- `--keep-plan-hover`: `#047857`
- `--warning`: `#D97706`
- `--panic-red`: `#E11D48`
- `--stress-level`: Dynamic CSS variable (`0.0` on Stage 1 → `1.0` on the final campaign stage) subtly tinting shadows, mascot aura, and top-bar warning pulse without breaking contrast.

### Persistent Layout
- **Sidebar (desktop) / Compact Plan Strip (mobile):** Non-interactive decoy items (*Dashboard*, *Synergy AI*, *Team Velocity*, *Billing & Plans [Active]*) with `lucide-react` icons, plus a live **Current Plan Card** that escalates whenever the player hits an upgrade trap (*Pro ₹999/mo* → *Enterprise ₹4,999/mo* → *Enterprise Ultra AI+ ₹19,999/mo* → *Board Member Tier ₹49,999/mo*).
- **Stage Card:** Centered `max-width: 760px`, `16px` radius, `1px solid var(--border-subtle)`, clean `24px` heading, persuasive corporate subcopy, and clear interactive area.
- **Mascot Panel:** Displays the current Synergy Sam `.svg` illustration + live speech bubble reacting to player actions and traps.

---

## 4. Visual Asset Craft Rules (Pure Geometric Vector System)

**Zero external image URLs. Zero broken `<img>` tags. Zero raw emojis used in place of illustrations.**
All custom artwork lives as standalone `.svg` files under `src/assets/` imported via Vite so every graphic renders sharply and can be swapped individually later if desired.

### Shared SVG Design Rules
- Use clean geometric primitives (`<rect>`, `<circle>`, `<ellipse>`, `<line>`, simple `<path>`), consistent rounded stroke caps (`stroke-linecap="round" stroke-linejoin="round"`), and unified brand colours (`#0F172A`, `#4F46E5`, `#059669`, `#E11D48`, `#F59E0B`, `#CBD5E1`, `#FFFFFF`).
- Never attempt complex organic anatomy or messy freehand paths.

### Required Asset Inventory
1. **Brand Assets (`src/assets/brand/`):**
   - `logo.svg` (`120×32`): Geometric cloud-infinity mark + crisp brand lockup.
   - `trust-badges.svg` (`360×44`): Parody `"SOC-999 CERTIFIED"` + `"0% CHURN AWARD"` pill badges.
   - `enterprise-trophy.svg` (`96×96`): Gold geometric trophy cup with sparkle stars.
   - `cancelled-stamp.svg` (`220×90`): Distressed crimson double-bordered ink stamp reading `CANCELLED`.
2. **Synergy Sam Mascot (`src/assets/mascot/`, ALL `200×200` viewBox):**
   - **Locked Shared Base Silhouette:** Every file MUST reuse the exact same geometric cloud body (overlapping white circles with `#0F172A` `3.5px` outline and soft `#E0E7FF` bottom shading), indigo headset band + mic boom (`#4F46E5`), and red clip-on tie (`#E11D48`). Only facial features, tie rotation, sweat drops, and tiny props change:
     - `sam-01-cheerful.svg` (Stages 1–2): Bright curved eyes, big smile, neat straight tie.
     - `sam-02-concerned.svg` (Stages 3–4): One raised brow, tight lopsided smile, slight side-eye.
     - `sam-03-sweating.svg` (Stages 5–6): Wide pupils, wavy mouth, 2 cyan sweat drops, crooked tie.
     - `sam-04-pleading.svg` (Stages 7–8): Oversized glossy puppy eyes, trembling frown, holding a crisp `"50% OFF"` placard.
     - `sam-05-unhinged.svg` (Stages 9–11): Spiral/dilated eyes, crooked headset, jagged stressed grin, motion shake lines around head.
     - `sam-06-defeated.svg` (Victory): Droopy X-eyes, slumped flat cloud, tiny white surrender flag.
3. **9 Corporate-Dread CAPTCHA Tiles (`src/assets/captcha/`, ALL `240×240` viewBox):**
   - Styled as crisp, desaturated flat editorial mini-posters (`#E2E8F0` / `#CBD5E1` backgrounds, `#0F172A` crisp ink strokes, single muted accent colour) so every tile is instantly recognizable at thumbnail size:
     1. `captcha-01.svg`: Minimal smartphone screen showing `1%` battery bar in crimson + `"Low Power"`.
     2. `captcha-02.svg`: Bleak empty spreadsheet window titled `Q4_FINAL_v9.xlsx` with endless grey cells.
     3. `captcha-03.svg`: Dark modal box with a frozen circular spinner stuck at `99%`.
     4. `captcha-04.svg`: Monday calendar column packed wall-to-wall with 6 red `"Quick Sync"` blocks.
     5. `captcha-05.svg`: Top-down empty white coffee mug beside a single dried brown ring stain.
     6. `captcha-06.svg`: Crossed-out Wi-Fi symbol inside a grey card reading `NO INTERNET`.
     7. `captcha-07.svg`: Flat envelope icon buried under an oversized red badge reading `9,999+`.
     8. `captcha-08.svg`: Video call window showing a blank silhouette tile labeled `"1 Participant • Muted"`.
     9. `captcha-09.svg`: Monochrome office window frame with a dark grey cloud and diagonal rain streaks.
4. **Stage Props (`src/assets/stages/`):**
   - `shredder.svg` (`240×120`): Sleek dark-slate office paper shredder with glowing green slot and shredded paper strips.
   - `os-shield.svg` (`64×64`): Parody blue/amber OS security alert shield.
   - `sad-cloud.svg` (`140×90`): Tiny melancholic cloud shedding one teardrop for Stage 1’s guilt banner.
   - `coupon.svg` (`200×80`): Perforated golden retention coupon reading `"STAY50 — 50% OFF FOREVER"`.

---

## 5. Core Engine, Telemetry & Scoring

### Stage Contract (`src/engine/types.ts`)
```ts
export type DailyModifier = 'double_drift' | 'aggressive_popups' | 'tiny_targets';
export type StageOutcome = 'clean' | 'baited' | 'hint_used' | 'secret_skip';

export interface StageProps {
  stageNumber: number;
  totalStages: number;
  dailyModifier: DailyModifier | null;
  onComplete: (result: { usedSecretSkip?: boolean }) => void;
  onTrapTriggered: (trapType: 'upgrade' | 'guilt_popup' | 'reset') => void;
  onMascotSpeak: (line: string) => void;
}
```

### Telemetry Tracked Silently
- `elapsedMs`: High-precision `performance.now()` timer running continuously across stages.
- `stageSplitsMs`: Completion duration per stage.
- `stageOutcomes`: Per-stage status (`clean`, `baited`, `hint_used`, `secret_skip`).
- `accidentalUpgrades`: Count of upgrade/keep traps clicked (triggers a non-blocking 1.4s trophy toast + raises displayed monthly bill; never resets stage progress).
- `guiltPopupsDismissed`: Count of dismissed fake popups/distractions.
- `mouseDistanceMetres`: Accumulated pointer travel converted via `px / 3780`.
- `hintsUsed`: Count of hints revealed (each adds `+10,000 ms` penalty).

### Rank Tiers (14-Stage Campaign)
- **Under 75s & 0 upgrades:** `S+ — Certified Dark-Pattern Immune`
- **Under 110s:** `S — Ruthless Unsubscriber`
- **Under 160s:** `A — Mildly Gaslit Survivor`
- **Under 240s:** `B — Retention Team's Favourite`
- **240s+:** `C — Still Paying ₹999 In Spirit`

### Hint Safety Net
- After **25 seconds** on any single stage, a subtle `"Stuck? Reveal Hint (+10s)"` button fades in at the bottom of the stage card so no player can ever soft-lock.

---

## 6. All 14 Stages Specification

1. **Stage 1 — The Button Swap:** Cheerful banner with `sad-cloud.svg`. Giant glowing green `"Keep My Happiness (Recommended)"` vs tiny muted `"cancel"`. First 2 hover/tap attempts smoothly swap button positions; 3rd attempt stays put and works. **Secret Skip:** `Tab` + `Enter` bypasses the swap immediately.
2. **Stage 2 — The Magnetic Evasion (Canvas 2D):** Responsive DPR-scaled HTML5 Canvas (`640×320` logical). Drawn `"Confirm Cancellation"` button repels the pointer using inverse-square spring physics with wall friction; herd it into a corner to click/tap. Giant static `"Upgrade to Pro Max"` trap sits dead-centre. Full touch-drag + generous corner tap hitbox on mobile.
3. **Stage 3 — The Gaslighting Exit Survey:** Mandatory textarea (min 60 chars). A disguised checked checkbox below (`"✨ AI Positivity Assist"`) rewrites negative words on input (`"expensive"` → `"incredible value"`, `"cancel"` → `"upgrade"`, `"bad"` → `"life-changing"`, `"hate"` → `"adore"`, `"stop"` → `"renew"`). Submit rejects text containing praise words. **Solution:** Uncheck `"AI Positivity Assist"` hidden in the footnote, or type 60 chars of clean neutral text.
4. **Stage 4 — The Fake Support Queue:** *"You are currently **#____** in line (random 4-digit position 1000–9999 per run). Wait scales with position (up to ~6h 42m at the start)."* Ticks down by 1 every 8s. The queue badge is a subtly editable `<input>` (dashed underline on hover/focus). Clicking it, typing `1` or `0`, and pressing Enter jumps to #1 and reveals `"Proceed to Cancellation"`.
5. **Stage 5 — The Unhinged Phone Verification:** Shows a generated 10-digit target code (e.g., `9876543210`) with a single unlabelled range slider from `0000000000` to `9999999999`. **Solution:** Click the tiny muted `"keypad"` link inside the card’s copyright footer (`© 2026 CloudSynergy Inc. • Accessibility: keypad`) to switch to a clean numeric input.
6. **Stage 6 — The Hostile Terms & Conditions:** Scrollable box with 30 parody clauses. `"I Have Read & Accept"` unlocks at `>= 96%` scroll. Stopping for >400ms makes scroll gently drift upward. At 50% scroll, an `"Attention Check!"` modal asks the company name (3 choices; wrong answer scrolls to top).
7. **Stage 7 — The "Hold to Confirm" Endurance Test:** Circular progress ring: *"Hold for 6.0s to confirm you hate productivity."* Supports mouse down, touch hold, and Spacebar hold. Fires fake distractions at `1.5s` (OS low-battery alert with `os-shield.svg`), `3.0s` (fake `"Restarting in 3s"` modal with bait button), and `4.8s` (confetti banner yelling `"Done! Release now!"`). Releasing early resets; holding through `6.0s` completes.
8. **Stage 8 — The Retention Chatbot:** Polished chat UI with `"SynergyBot"` looping circular retention scripts on quick-reply buttons. **Solutions:** (a) Click the tiny `×` close icon camouflaged inside SynergyBot’s avatar badge in the chat header, OR (b) **Secret Skip:** send `/sudo cancel` or `cancel --force` in the chat input.
9. **Stage 9 — The Upsell Gravity Drop (Canvas 2D):** Responsive Canvas (`640×360` logical). Drag the `"Cancellation Token"` from the top into `shredder.svg` at the bottom while 3 orbiting `"Annual -40%"` / `"AI Add-on"` / `"Free Mug"` gravity wells pull it off course. Touching a well triggers an upgrade toast and respawns the token at top. Works with mouse and touch drag.
10. **Stage 10 — The Consent Labyrinth:** 3×3 grid of 9 active retention toggles (*"3 AM Promo SMS"*, *"Auto-Renew Forever"*, etc.) with Lights-Out neighbour flip-backs. **Clever Solution:** Beneath the giant green `"Accept All & Stay"` button is tiny 10px muted copy: *"By continuing you agree to stay forever unless you click here."* Clicking `"here"` cascades all 9 toggles OFF and unlocks `"Continue"`.
11. **Stage 11 — The Final Guilt-Trip CAPTCHA:** *"Select all images where you feel genuinely happy without CloudSynergy Pro."* Displays the 3×3 grid of `captcha-01.svg` through `captcha-09.svg`. Selecting tiles triggers snarky guilt captions and fails verification. **Solution:** Leave 0 tiles selected and click `"Skip / None of these"`.
12. **Stage 12 — The Guilt-Trip Pileup:** Four stacked guilt modals cover `"Confirm Cancellation"`. Drag each aside (pointer/touch); fake `×` buttons shake with *"You can't just close feelings."* Green trap buttons trigger upgrades. **Secret Skip:** press `Escape` three times quickly to scatter remaining modals, then confirm.
13. **Stage 13 — The Mandatory Exit Interview:** Full calendar with every date marked `"Full"`. Timezone `<select>` includes `"Self-Serve Cancel (No Human Empathy)"`, which unlocks `"Cancel Without Empathy"`.
14. **Stage 14 — The Tear-Away Boss Fight:** Crisp `"ACTIVE SUBSCRIPTION CERTIFICATE"` ticket with a vertical dashed tear line and animated Synergy Sam trying to nudge the tear back up every 30%. Drag the scissors handle smoothly from `0%` to `100%` (mouse or touch) to rip the ticket in half, slam `cancelled-stamp.svg` onto the screen with a Web Audio thud + paper rip, and stop the timer.

---

## 7. Receipt Generator & Daily Gauntlet

### Thermal Receipt PNG (`src/engine/receiptRenderer.ts`)
- Offscreen HTML5 Canvas (`440×740`, `2×` DPR) styled as a serrated-edge thermal receipt using bundled `JetBrains Mono` and `Plus Jakarta Sans`:
  - Header: `CLOUDSYNERGY PRO` / `OFFICIAL CANCELLATION RECEIPT` / mode + date.
  - Bold Final Time + Rank badge.
  - Telemetry breakdown: stages survived, accidental upgrades + final monthly bill, guilt popups dismissed, cursor distance (metres), hint penalties.
  - Decorative vector barcode, `"PLEASE COME BACK :("` footer, and rotated crimson `CANCELLED` stamp.
- Modal actions: **Download PNG**, **Copy Spoiler-Free Share Text**, **Play Daily Gauntlet**, **Speedrun Again**.

### Daily Gauntlet Mode
- Local `YYYY-MM-DD` string hashed into Mulberry32 PRNG deterministically selects **5 stages** + **1 Daily Modifier** (`double_drift`, `aggressive_popups`, or `tiny_targets`).
- Persists Campaign and Daily personal bests in `localStorage`.
