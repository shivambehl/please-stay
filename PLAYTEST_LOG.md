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

---

## Iteration 2

### Matrix

| Check | Result | Notes |
| --- | --- | --- |
| Desktop campaign, 1440×900 | Pass | All 12 stages completed. 2 accidental upgrades, plan reached Enterprise Ultra AI+ ₹19,999/mo, secret skip recorded as ⚡. Final time 00:38.63, rank S. Receipt downloaded and share text copied. |
| Mobile touch campaign, 375×812 | Pass | All 12 stages completed with touch input. Landing headline bottom y=170 and primary CTA bottom y=470, within the 812px viewport. Final time 00:42.79, rank S. |
| Daily Gauntlet, 1440×900 | Pass | Label “Stage 1 of 5 · Daily · Tiny Cancel Buttons”. All 5 stages completed. Final time 00:14.89, rank S+. Personal best stored at `please-stay:pb:daily:2026-12-22`. |
| State reset | Pass | **Speedrun Again** remained in the same document. Timer read `00:00.04` as the new run started, plan returned to `Pro ₹999/mo`, stress returned to `0.000`, mascot returned to `sam-01`, receipt closed, and the stage returned to Stage 1 of 12. |
| Network / console / canvas | Pass | 0 console errors, 0 page errors, 0 failed requests, no broken images, no horizontal overflow. Receipt canvas was 880×1480 with non-uniform pixels. |
| Share text | Pass | Desktop, mobile, and daily clipboard text matched the displayed text. Each had 5 lines and no `undefined`, `NaN`, or stage spoilers. |
| Stage 11 CAPTCHA selection | Pass | The tile selector now targets buttons that contain an image. Desktop and mobile taps landed on the first CAPTCHA image, one tile stayed selected after the failed verification, and the mute control stayed at “Mute sound”. After deselecting the tile, “Skip / None of these” completed the stage. |

The first run of this iteration stopped the desktop journey at Stage 11 because the newly added viewport screenshot used an undefined `mode` variable in the playtest script. After that screenshot path used the journey output directory, the rerun passed all three journeys.

### P0 (Blockers)

- None in the game. All stages completed within the 25-second limit, with no crashes, console errors, or failed network requests.

### P1 (UX / Visual / Mobile)

- Stage 1 on desktop, after the buttons swap: **Keep My Happiness (Recommended)** moves to the lower slot at `top: 96px`. The two-line button extends past the 150px button area, and `overflow: hidden` cuts off the bottom of the button, including part of “(Recommended)”.
- Stage 9: the shredded paper strips in `shredder.svg` extend below the 240×120 viewBox. Strips that start at y=90 with heights of 34 and 42 end at y=124 and y=132, so their lower ends are cut flat at the canvas and in the SVG.
- Stage 12: during the tear, the scissors handle covers “Enabled” and “HAPPINESS” on the right side of the certificate. Synergy Sam, who moves down the right side and nudges left, also covers the right-hand certificate details on desktop and mobile.

### P2 (Polish)

- Mobile top bar truncates the page title to “CloudSynergy Pro — Accou…”.
- Stage 7 distraction popups cover the hold timer while the player holds the button. This is part of the hold distraction.
- Mobile full-page screenshots of Stage 10 after the cascade and of Stage 11 show the sticky top bar lower in the page, with a blank band under the mobile plan strip. The viewport screenshot of Stage 11 shows the header once, in its normal position. The page has two `header` elements: the top bar and the card header. The shifted header matches full-page capture of a sticky element while the page is scrolled.
- The torn Stage 12 certificate has its title split across the two halves, which follows from tearing the certificate.

### Targeted fixes

1. `src/stages/Stage01ButtonSwap.module.css`: give the button area enough height for the swapped lower position of the two-line keep button.
2. `src/assets/stages/shredder.svg`: shorten the shredded paper strips so every strip ends inside the 120px viewBox, keeping the required 240×120 dimensions.
3. `src/stages/Stage12TearAwayBoss.module.css`: keep the certificate detail text clear of the central scissors path, and keep Synergy Sam near the right edge so he does not cover the detail text. Keep the tear mechanics and nudging behavior.
4. `scripts/playtest.mjs`: select Stage 11 CAPTCHA tiles by `button[aria-pressed]:has(img)` so the mute button is excluded, and save the viewport capture in the journey directory.

### Verification after fixes

- `npm run typecheck`: exit 0.
- `npm test`: 4 files, 49 tests passed.
- `npm run build`: exit 0.
- Playwright suite, saved in `playtest-artifacts/iter-2-after/`: exit 0. Desktop campaign, mobile touch campaign, and Daily Gauntlet all passed.
- State reset after **Speedrun Again**: same document, timer `00:00.06`, plan `Pro ₹999/mo`, stress `0.000`, mascot `sam-01`, Stage 1 of 12.
- Console errors, page errors, failed requests: 0 in all three journeys.
- Share text copied in all three journeys, with no formatting problems.
- Stage 11 CAPTCHA: tile tap selected a tile on desktop and mobile, and the mute label remained “Mute sound”.

Visual recheck:

- Desktop Stage 1 after the swap: **Keep My Happiness (Recommended)** is fully visible inside the button area, with space below it.
- Stage 9 on desktop and mobile: the shredded paper strips end in rounded tips inside the canvas.
- Desktop Stage 12 mid-tear: the scissors and Synergy Sam sit clear of “Enabled”, “HAPPINESS”, and “Guaranteed*”.
- Mobile Stage 12: the narrowed detail columns wrap awkwardly. “AUTO-RENEW” breaks into “AUTO-” and “RENEW”, “Valued Customer” and “₹999 / month” wrap onto two lines, and the scissors still covers the start of “Enabled”, leaving “bled” visible. This layout regression is carried into iteration 3.

---

## Iteration 3

### Matrix

| Check | Result | Notes |
| --- | --- | --- |
| Desktop campaign, 1440×900 | Pass | All 12 stages completed. Stage 11 tile selection was exercised, and the mute control stayed at “Mute sound”. |
| Mobile touch campaign, 375×812 | Pass for gameplay | All 12 stages completed with touch input. Landing headline bottom y=170 and primary CTA bottom y=470, within the 812px viewport. |
| Daily Gauntlet, 1440×900 | Pass | “Stage 1 of 5 · Daily · Tiny Cancel Buttons”. All 5 stages completed. |
| State reset | Pass | Same document after **Speedrun Again**. Timer `00:00.06`, plan `Pro ₹999/mo`, stress `0.000`, mascot `sam-01`, Stage 1 of 12. |
| Network / console / canvas | Pass | 0 console errors, 0 page errors, and 0 failed requests in all three journeys. |
| Share text | Pass | Copied in all three journeys. |

### P0 (Blockers)

- None.

### P1 (UX / Visual / Mobile)

- Mobile Stage 12 certificate details, carried over from iteration 2. The mobile detail grid has unequal side margins (`10px` on the left and `58px` on the right), which shifts the column gap to the left of the perforation. The right-hand labels then start underneath the scissors, so mid-tear the scissors hides the start of “Enabled”. The narrow columns also wrap “AUTO-RENEW” as “AUTO-” / “RENEW”, and wrap “Valued Customer” and “₹999 / month”.

### P2 (Polish)

- Mobile top bar truncates the page title to “CloudSynergy Pro — Accou…”.
- After the certificate is torn, the cancelled stamp lies across some of the certificate details.
- Mobile full-page screenshots can show the sticky top bar at its scrolled position. The viewport screenshot shows the header once, in place.

### Targeted fixes

1. `src/stages/Stage12TearAwayBoss.module.css`: on screens up to 520px wide, use equal side margins so the gap between detail columns stays centred on the tear line and clear of the 48px scissors handle. Reserve space on the right of the right-hand column for Synergy Sam, and keep each label and value on one line at a slightly smaller size. Desktop layout and tear mechanics stay as they are.
2. `src/stages/Stage12TearAwayBoss.module.css`: after the first mobile recheck, the scissors circle still touched the “HAPPINESS” label during the tear, and the torn left half moved far enough left that the stage area clipped the start of “Valued Customer”. On narrow screens, keep the 48px scissors touch target and draw the visible handle smaller inside it. Move the torn halves apart by 10px with a 5° rotation so both halves stay inside the stage area.

### Verification after fixes

- `npm run typecheck`: exit 0.
- `npm test`: 4 files, 49 tests passed.
- `npm run build`: exit 0.
- Playwright suite, saved in `playtest-artifacts/iter-3-after/`: exit 0.

| Check | Result | Notes |
| --- | --- | --- |
| Desktop campaign, 1440×900 | Pass | All 12 stages completed. 2 accidental upgrades and the Stage 1 secret skip. Share grid `⚡🟩🟩🟩🟩🟩🟩🟩🟩🟩🟨🟩`. Receipt downloaded. |
| Mobile touch campaign, 375×812 | Pass | All 12 stages completed with touch, including Canvas Stages 2 and 9, the Stage 7 hold, and the Stage 12 tear. Landing headline bottom y=170 and primary CTA bottom y=470, within the 812px viewport. |
| Daily Gauntlet, 1440×900 | Pass | “Stage 1 of 5 · Daily · Tiny Cancel Buttons”. All 5 stages completed. Daily personal best saved in `localStorage`. |
| State reset | Pass | **Speedrun Again** stayed in the same document. Timer `00:00.05` as the restarted run began, plan `Pro ₹999/mo`, stress `0.000`, mascot `sam-01`, Stage 1 of 12, receipt closed. |
| Network / console / canvas | Pass | 0 console errors, 0 page errors, 0 failed responses, no broken images, no horizontal overflow. Stage 2 canvas, Stage 9 canvas, and the 880×1480 receipt canvas contained non-uniform pixels. |
| Share text | Pass | Desktop, mobile, and daily clipboard contents matched the displayed five-line share text, with no `undefined`, `NaN`, or stage spoilers. |
| Stage 11 CAPTCHA | Pass | Taps selected a CAPTCHA tile. Failed verification showed “Incorrect. Clearly you need CloudSynergy Pro.” Mute stayed “Mute sound”. Artwork was readable on desktop and mobile. |

Visual recheck:

- Mobile Stage 12 before tearing: “SUBSCRIBER / Valued Customer”, “BILLING / ₹999 / month”, “AUTO-RENEW / Enabled”, and “HAPPINESS / Guaranteed*” each fit on one line.
- Mobile Stage 12 at 46% torn: the scissors handle sits between the columns, and “HAPPINESS” and “Guaranteed*” are fully visible. Synergy Sam stays at the right edge, clear of the text.
- Mobile Stage 12 after tearing: both halves remain inside the stage area, and “Valued Customer” and “₹999 / month” are fully visible. The cancelled stamp crosses the centre of the torn certificate.
- Desktop Stage 12 mid-tear: detail labels remain clear of the scissors and Synergy Sam.
- Stage 1 swapped button, Stage 2 mobile decoy text, Stage 9 shredder strips, mobile landing, and the receipt layout remain clean.
- Remaining P2: the mobile top bar truncates “CloudSynergy Pro — Account & Billing” to “CloudSynergy Pro — Accou…”. Mobile full-page captures of scrolled stages place the sticky top bar at the scrolled viewport position; the viewport capture shows one header in its normal place.

Iteration 3 ends with no remaining P0 or P1 issues.
