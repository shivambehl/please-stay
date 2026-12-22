# Please Stay — Playtest Log

Playwright playtests run against the production build served by `vite preview`.

Command: `npm run build && npm run playtest -- <iteration>`

Artifacts (screenshots, receipt PNGs, JSON results) are written to `playtest-artifacts/iter-<N>/`, which is gitignored.

Journeys in every iteration:

1. Desktop full campaign at 1440×900, including two accidental upgrade traps and the Stage 1 keyboard secret skip.
2. Mobile touch campaign at 375×812.
3. Daily Gauntlet at 1440×900.

Each stage has a 25-second timeout.

---

## Iteration 1

### Matrix

| Check | Result | Notes |
| --- | --- | --- |
| Desktop campaign, 1440×900 | Fail | Stages 1–8 completed. Stage 9 stopped after the drag path was caught by the “Annual Plan -40%” gravity well, and the script did not try another drag. |
| Mobile touch campaign, 375×812 | Fail | Stages 1–8 completed. Stage 9 stopped for the same reason. The landing primary CTA ended at y=837 in an 812px viewport. |
| Daily Gauntlet, 1440×900 | Pass for gameplay | All 5 stages completed, modifier “Tiny Cancel Buttons” shown, receipt downloaded, share text copied, daily personal best saved. The script incorrectly applied campaign-only checks to this journey. |
| State reset | Not reached on desktop campaign | Daily “Speedrun Again” restarted the daily run in the same document with timer `00:00.05`, plan `₹999/mo`, and stress `0.000`. |
| Network / console / canvas | Pass | 0 console errors, 0 page errors, 0 failed responses. Stage 2 and Stage 9 canvases and the daily receipt canvas contained drawn pixels. Receipt canvas was 880×1480. |

### P0 (Blockers)

- None confirmed in the game. No crashes, console errors, network failures, or blank canvases.
- Stage 9 did not finish in the desktop and mobile journeys. The mascot line said “Annual Plan -40%” caught the token, which is the intended gravity-well trap. The playtest made one drag attempt and then waited until the timeout. A retry is needed to determine whether the stage remains winnable.

### P1 (UX / Visual / Mobile)

- Mobile landing at 375×812: the mascot card is placed above the headline, so the bottom of **Start Speedrun** sits at y=837, below the 812px fold.
- Mobile Stage 2: the canvas decoy label is clipped to “pgrade to Pro Ma”, and the subtitle “Only ₹2,499/mo more · Recommended” is clipped at both ends. The enlarged mobile font is wider than the decoy button.
- Desktop upgrade toast appears at the top right and covers Synergy Sam’s speech bubble.

### P2 (Polish)

- Stage 12: while tearing, the scissors handle passes over the certificate’s “AUTO-RENEW” and “HAPPINESS” details.
- Stage 7 instructions mention holding with the mouse, which reads oddly on touch screens.

### Playtest script issues

- Daily Gauntlet was checked against desktop campaign expectations: two upgrades, secret skip, campaign personal best, and `sam-01` on replay. Daily runs can start on a later stage, so the opening mascot follows that stage.
- Stage 9 solver attempted the drag only once.

### Targeted fixes

1. `src/components/LandingScreen.module.css`: on narrow screens, place the headline and mode buttons before the mascot card and tighten spacing so the primary CTA is fully above the fold at 375×812.
2. `src/stages/Stage02MagneticEvasion.tsx`: fit the decoy title and subtitle within the decoy button width.
3. `src/components/AccidentalUpgradeToast.module.css`: move the desktop toast to the bottom-right corner so it does not cover the mascot speech bubble.
4. `scripts/playtest.mjs`: retry the Stage 9 drag along alternate edge routes after a gravity-well capture, and apply campaign-only assertions only to the campaign journey.

### Verification after fixes

- `npm run typecheck`: exit 0.
- `npm test`: 4 files, 49 tests passed.
- `npm run build`: exit 0.
- Playwright suite, saved in `playtest-artifacts/iter-1-after/`: exit 0.

| Check | Result | Notes |
| --- | --- | --- |
| Desktop campaign, 1440×900 | Pass | All 12 stages completed. 2 accidental upgrades, plan escalated to Enterprise Ultra AI+ ₹19,999/mo, secret skip recorded as ⚡, receipt downloaded, share text copied. |
| Mobile touch campaign, 375×812 | Pass | All 12 stages completed with touch. Landing headline bottom y=170 and primary CTA bottom y=470, inside the 812px viewport. |
| Daily Gauntlet, 1440×900 | Pass | 5 stages completed with “Tiny Cancel Buttons”. Daily personal best saved under `please-stay:pb:daily:2026-12-22`. |
| State reset | Pass | **Speedrun Again** stayed in the same document. Timer showed `00:00.06`, plan returned to `₹999/mo`, stress returned to `0.000`, mascot returned to `sam-01`, and the run returned to Stage 1 of 12. |
| Network / console / canvas | Pass | 0 console errors, 0 page errors, 0 responses with status 404 or 5xx, no broken images, no horizontal overflow. Stage 2, Stage 9, and receipt canvases were non-blank. Receipt canvas was 880×1480. |
| Share text | Pass | Clipboard matched the displayed text. Five lines, no `undefined`, `NaN`, or stage spoilers. |

Visual recheck:

- Mobile landing now shows the headline and both mode buttons above the fold, with the mascot card below them.
- Mobile Stage 2 decoy now reads “Upgrade to Pro Max” and “Only ₹2,499/mo more · Recommended” inside the button.
- Desktop upgrade toast now appears at the bottom right and leaves the mascot speech bubble visible.
- Stage 9 completed on the second drag after the first route met a gravity well. The gravity-well behavior was left unchanged.
- The Stage 11 tile selector `button[aria-pressed]` matched the mute button, which also has `aria-pressed`. The taps landed on the sound control, so CAPTCHA tile selection was not exercised. The stage still completed through “Skip / None of these”. This is a playtest selector issue to correct in the next iteration.
- Mobile Stage 11 full-page capture shows the sticky header twice. This needs a viewport check to see whether it is a stitching artifact.
- Remaining P2: the Stage 12 scissors handle crosses certificate details while tearing.
