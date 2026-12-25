/**
 * Record a ~15s Reddit demo clip (stage-1 dodge, stage-3 rewrite, receipt modal).
 *
 * Usage: node scripts/launch-clip.mjs
 *
 * Requires: npm run build first. Uses vite preview + Playwright (Chrome channel).
 * Writes playtest-artifacts/launch-clip.webm and launch-clip.mp4 (if ffmpeg exists).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import {
  ROOT,
  STAGE_TIMEOUT_MS,
  sleep,
  freePort,
  waitForServer,
  startPreview,
  makeInput,
  heading,
  stageLabel,
  receiptOpen,
  dismissOfferIfPresent,
  buildSolvers,
} from './playtest.mjs';

const ARTIFACTS = path.join(ROOT, 'playtest-artifacts');
const RAW_DIR = path.join(ARTIFACTS, 'launch-clip-raw');
const OUT_WEBM = path.join(ARTIFACTS, 'launch-clip.webm');
const OUT_MP4 = path.join(ARTIFACTS, 'launch-clip.mp4');
const MARKERS_JSON = path.join(ARTIFACTS, 'launch-clip-markers.json');

const distIndex = path.join(ROOT, 'dist', 'index.html');
if (!fs.existsSync(distIndex)) {
  console.log('dist/ missing — running npm run build…');
  const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit', shell: false });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

function resolveFfmpegBin() {
  const candidates = ['ffmpeg', '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'];
  for (const candidate of candidates) {
    const system = spawnSync(candidate, ['-version'], { stdio: 'ignore' });
    if (system.status === 0) return candidate;
  }
  const names = process.platform === 'win32' ? ['ffmpeg-win64.exe'] : ['ffmpeg-mac', 'ffmpeg-linux', 'ffmpeg-linux-arm64'];
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(process.env.HOME || '', 'Library', 'Caches', 'ms-playwright'),
    path.join(process.env.HOME || '', '.cache', 'ms-playwright'),
  ].filter(Boolean);
  for (const root of roots) {
    let entries;
    try {
      entries = fs.readdirSync(root);
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.startsWith('ffmpeg-')) continue;
      for (const name of names) {
        const candidate = path.join(root, entry, name);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

async function runClipJourney(page, input, cdp, markers) {
  const t0 = Date.now();
  const mark = (key) => {
    markers[key] = (Date.now() - t0) / 1000;
  };
  const log = [];
  const noopShot = async () => {};
  const dir = RAW_DIR;
  const solversBase = buildSolvers({
    page,
    input,
    touch: false,
    journey: 'desktop',
    shot: noopShot,
    log,
    cdp,
    dir,
    polishFailures: [],
  });

  const solvers = {
    ...solversBase,
    'Are you sure you want to cancel your subscription?': async () => {
      mark('stage1');
      const cancel = page.locator('[data-cancel]');
      const box = await cancel.boundingBox();
      if (box) {
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        for (let i = 0; i < 22; i += 1) {
          const angle = (i / 22) * Math.PI * 4;
          await page.mouse.move(cx + Math.sin(angle) * 90, cy + Math.cos(angle) * 50);
          await sleep(180);
        }
      }
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
      for (let i = 0; i < 8; i += 1) {
        await page.keyboard.press('Tab');
        const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
        if (label === 'cancel subscription') break;
      }
      await page.keyboard.press('Enter');
    },

    'Before you go, tell us why you are leaving': async () => {
      mark('stage3');
      const textarea = page.locator('textarea');
      await textarea.click();
      const demo =
        'This is way too expensive and I hate this product. I need to cancel right now because ';
      for (const char of demo) {
        await page.keyboard.type(char, { delay: 55 });
      }
      await sleep(1200);
      const checkbox = page.locator('input[type="checkbox"]');
      if (await checkbox.isChecked()) await checkbox.click();
      await textarea.click();
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
      await page.keyboard.type(
        'I am leaving only because my team no longer needs this category of software for our workflows.',
      );
      await page.locator('button', { hasText: 'Submit Feedback' }).first().click();
    },
  };

  await input.tapLocator(page.locator('button', { hasText: 'Start Speedrun' }).first());
  await page.waitForSelector('section h1', { timeout: 8000 });
  await sleep(300);

  for (let n = 0; n < 14; n += 1) {
    if (await receiptOpen(page)) break;
    await dismissOfferIfPresent(page, input, log);
    const h = await heading(page);
    const solver = solvers[h];
    if (!solver) throw new Error(`No solver for heading: ${h}`);
    const deadline = Date.now() + STAGE_TIMEOUT_MS;
    await solver();
    while (Date.now() < deadline) {
      if (await receiptOpen(page)) break;
      if ((await heading(page)) !== h) break;
      await dismissOfferIfPresent(page, input, log);
      await sleep(80);
    }
    if (await receiptOpen(page)) break;
    await sleep(200);
  }

  await page.waitForSelector('[role="dialog"][aria-labelledby="receipt-title"]', { timeout: 12_000 });
  mark('receipt');
  await page.evaluate(() => document.fonts.ready);
  await sleep(5000);
}

function stitchWithFfmpeg(rawPath, markers, ffmpegBin) {
  const s1 = Math.max(0, markers.stage1 - 0.25);
  const s3 = markers.stage3;
  const sr = markers.receipt;
  const filter = [
    `[0:v]trim=start=${s1}:duration=4,setpts=PTS-STARTPTS[v1]`,
    `[0:v]trim=start=${s3}:duration=5,setpts=PTS-STARTPTS[v2]`,
    `[0:v]trim=start=${sr}:duration=5,setpts=PTS-STARTPTS[v3]`,
    `[v1][v2][v3]concat=n=3:v=1:a=0[out]`,
  ].join(';');
  const stitched = path.join(ARTIFACTS, 'launch-clip-stitched.webm');
  const run = spawnSync(
    ffmpegBin,
    ['-y', '-i', rawPath, '-filter_complex', filter, '-map', '[out]', '-an', stitched],
    { stdio: 'inherit' },
  );
  if (run.status !== 0) {
    console.warn('ffmpeg stitch failed — copying full raw recording to launch-clip.webm');
    fs.copyFileSync(rawPath, OUT_WEBM);
    return OUT_WEBM;
  }
  fs.renameSync(stitched, OUT_WEBM);
  return OUT_WEBM;
}

async function main() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  fs.rmSync(RAW_DIR, { recursive: true, force: true });
  fs.mkdirSync(RAW_DIR, { recursive: true });

  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}/`;
  const preview = startPreview(port);
  let browser;
  const shutdown = () => preview.stop();
  process.on('exit', shutdown);
  process.on('SIGINT', () => {
    shutdown();
    process.exit(130);
  });

  const markers = {};
  let videoPath;

  try {
    waitForServer.lastOutput = preview.output;
    await waitForServer(baseUrl);
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: RAW_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const input = makeInput(page, cdp, false);
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await sleep(400);
    await runClipJourney(page, input, cdp, markers);
    videoPath = await page.video().path();
    await context.close();
  } finally {
    if (browser) await browser.close().catch(() => {});
    preview.stop();
  }

  fs.writeFileSync(MARKERS_JSON, JSON.stringify(markers, null, 2));
  console.log('Markers (seconds):', markers);

  const rawResolved = videoPath && fs.existsSync(videoPath) ? videoPath : fs.readdirSync(RAW_DIR).find((f) => f.endsWith('.webm'));
  const rawPath = rawResolved?.includes(path.sep) ? rawResolved : path.join(RAW_DIR, rawResolved || '');
  if (!rawPath || !fs.existsSync(rawPath)) {
    console.error('No video file produced');
    process.exitCode = 1;
    return;
  }

  const fullCopy = path.join(ARTIFACTS, 'launch-clip-full.webm');
  fs.copyFileSync(rawPath, fullCopy);

  const ffmpegBin = resolveFfmpegBin();
  if (ffmpegBin && markers.stage1 != null && markers.stage3 != null && markers.receipt != null) {
    stitchWithFfmpeg(fullCopy, markers, ffmpegBin);
    if (fs.existsSync(OUT_WEBM)) {
      spawnSync(ffmpegBin, ['-y', '-i', OUT_WEBM, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', OUT_MP4], {
        stdio: 'inherit',
      });
    }
  } else {
    fs.copyFileSync(rawPath, OUT_WEBM);
    console.warn('ffmpeg missing or markers incomplete — full run saved as launch-clip.webm');
  }

  console.log(`Wrote ${OUT_WEBM}`);
  if (fs.existsSync(OUT_MP4)) console.log(`Wrote ${OUT_MP4}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});