# Please Stay

**Please Stay** is a client-side dark-pattern speedrun game. Your only goal is to cancel a fictional **₹999/month CloudSynergy Pro** subscription while Synergy Sam and fourteen layers of retention tricks try to keep you subscribed.

- 14-stage cancellation campaign with a live speedrun timer and per-stage splits
- Daily Gauntlet: a deterministic 5-stage run seeded by the local `YYYY-MM-DD` date, with one daily modifier
- Progressive Synergy Sam mascot, from cheerful to defeated
- Downloadable thermal receipt PNG rendered on an HTML5 Canvas at 2× resolution
- Spoiler-free share text with an emoji stage grid
- Personal bests for the campaign and each Daily Gauntlet, stored in `localStorage`
- A hint appears after 25 seconds on any stage
- Procedural Web Audio sound with a persistent mute toggle
- Fully static: no backend and no external API calls

## Local commands

Requires Node.js 20 or newer.

```bash
npm ci
npm run dev        # start the Vite development server
npm run typecheck  # TypeScript strict check
npm test           # run the Vitest suite once
npm run build      # typecheck and build the static site into dist/
npm run preview    # serve the production build locally
```

The production build uses relative asset paths (`base: './'`), so `dist/` can be hosted from any path, including a GitHub Pages project site.

## GitHub Pages

The site deploys automatically through GitHub Actions (`.github/workflows/deploy.yml`) on every push to `main`.

Live site: [https://shivambehl.github.io/please-stay/](https://shivambehl.github.io/please-stay/)

Repository: [https://github.com/shivambehl/please-stay](https://github.com/shivambehl/please-stay)

## Project layout

```text
src/
├── assets/       # geometric SVG artwork: brand, mascot, captcha, stage props
├── components/   # SaaS shell, mascot panel, landing screen, receipt modal
├── engine/       # PRNG, telemetry, sound, canvas receipt renderer
├── stages/       # the 14 dark-pattern stages and the stage registry
└── styles/       # design tokens and global styles
```

Please Stay is a parody. CloudSynergy Pro is fictional.
