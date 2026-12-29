/**
 * Playwright playtest for the built Please Stay static bundle.
 *
 * Usage: node scripts/playtest.mjs <iteration>
 *
 * Starts `vite preview` on a free local port, runs three journeys in headless
 * Chromium (Google Chrome channel), records diagnostics and screenshots under
 * playtest-artifacts/iter-<N>/, and shuts the preview server down on exit.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STAGE_TIMEOUT_MS = 25_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not ready */
    }
    await sleep(200);
  }
  throw new Error(`Preview server did not start at ${url}${waitForServer.lastOutput ? `\n${waitForServer.lastOutput()}` : ''}`);
}

function startPreview(port) {
  const child = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true },
  );
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  const stop = () => {
    if (child.exitCode !== null || child.killed) return;
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  };
  return { child, stop, output: () => output };
}

/* ------------------------------------------------------------------ */
/* Page helpers                                                        */
/* ------------------------------------------------------------------ */

function attachDiagnostics(page, bucket) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bucket.consoleErrors.push({ stage: bucket.currentStage, text: msg.text() });
  });
  page.on('pageerror', (error) => {
    bucket.pageErrors.push({ stage: bucket.currentStage, text: String(error?.stack || error) });
  });
  page.on('response', (response) => {
    const status = response.status();
    bucket.requests += 1;
    if (status === 404 || status >= 500) {
      bucket.failedResponses.push({ stage: bucket.currentStage, status, url: response.url() });
    }
  });
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText || '';
    if (!failure.includes('ERR_ABORTED')) {
      bucket.failedResponses.push({ stage: bucket.currentStage, status: 'failed', url: request.url(), failure });
    }
  });
}

async function pageAudit(page) {
  return page.evaluate(() => {
    const brokenImages = [...document.images]
      .filter((img) => img.complete === false || img.naturalWidth === 0)
      .map((img) => img.currentSrc || img.src || img.alt);
    const canvases = [...document.querySelectorAll('canvas')].map((canvas) => {
      const ctx = canvas.getContext('2d');
      if (!ctx || canvas.width === 0 || canvas.height === 0) return { width: canvas.width, height: canvas.height, blank: true };
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set();
      let opaque = 0;
      let samples = 0;
      const step = Math.max(4, Math.floor(data.length / 4 / 4000)) * 4;
      for (let i = 0; i < data.length; i += step) {
        samples += 1;
        if (data[i + 3] > 0) opaque += 1;
        colors.add(`${data[i] >> 3},${data[i + 1] >> 3},${data[i + 2] >> 3},${data[i + 3] >> 5}`);
      }
      return {
        width: canvas.width,
        height: canvas.height,
        uniqueColors: colors.size,
        opaqueRatio: samples ? opaque / samples : 0,
        blank: colors.size < 4 || opaque === 0,
        label: canvas.getAttribute('aria-label') || '',
      };
    });
    const overflowX = document.documentElement.scrollWidth > window.innerWidth + 1;
    const overflowing = [];
    if (overflowX) {
      for (const el of document.querySelectorAll('body *')) {
        const rect = el.getBoundingClientRect();
        if (rect.right > window.innerWidth + 1 && rect.width > 0) {
          overflowing.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(rect.right)}`);
          if (overflowing.length >= 6) break;
        }
      }
    }
    const mascot = document.querySelector('aside[aria-label^="Synergy Sam"] img');
    const shell = document.querySelector('[style*="--stress-level"]');
    return {
      brokenImages,
      canvases,
      overflowX,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowing,
      mascot: mascot ? { src: mascot.getAttribute('src'), alt: mascot.getAttribute('alt') } : null,
      stress: shell ? getComputedStyle(shell).getPropertyValue('--stress-level').trim() : null,
      plan: [...document.querySelectorAll('*')]
        .filter((el) => el.children.length === 0 && /₹[\d,]+\/mo/.test(el.textContent || ''))
        .map((el) => el.textContent.trim())
        .slice(0, 4),
      timer: document.querySelector('[role="timer"]')?.textContent?.trim() || null,
      mute: document.querySelector('button[aria-label*="sound"]')?.getAttribute('aria-label') || null,
    };
  });
}

async function heading(page) {
  return page.evaluate(() => document.querySelector('section h1')?.textContent?.trim() || document.querySelector('h1')?.textContent?.trim() || '');
}

async function stageLabel(page) {
  return page.evaluate(() => document.querySelector('[class*="stageTag"]')?.textContent?.trim() || '');
}

async function receiptOpen(page) {
  return page.evaluate(() => Boolean(document.querySelector('[role="dialog"][aria-labelledby="receipt-title"]')));
}

async function boxOf(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element has no bounding box');
  return { ...box, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function makeInput(page, cdp, touch) {
  const press = async (x, y) => {
    if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    else {
      await page.mouse.move(x, y);
      await page.mouse.down();
    }
  };
  const move = async (x, y) => {
    if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    else await page.mouse.move(x, y);
  };
  const release = async (x, y) => {
    if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
    void x;
    void y;
  };
  const tap = async (x, y) => {
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  };
  const tapLocator = async (locator) => {
    const b = await boxOf(locator);
    // Avoid tapping elements hidden underneath the sticky top bar.
    const hit = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return el ? `${el.tagName}:${el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 40) || ''}` : null;
      },
      { x: b.x, y: b.y },
    );
    await tap(b.x, b.y);
    return { x: b.x, y: b.y, hit };
  };
  return { press, move, release, tap, tapLocator };
}

async function dismissOfferIfPresent(page, input, log) {
  const close = page.getByRole('button', { name: 'Dismiss offer' });
  if (await close.isVisible().catch(() => false)) {
    await input.tapLocator(close);
    log.push('    dismissed aggressive popup');
  }
}

/* ------------------------------------------------------------------ */
/* Stage solvers                                                       */
/* ------------------------------------------------------------------ */

function buildSolvers(ctx) {
  const { page, input, touch, journey, shot, log, cdp, dir, polishFailures } = ctx;
  const buttonByText = (text) => page.locator('button', { hasText: text }).first();

  return {
    'Are you sure you want to cancel your subscription?': async () => {
      if (journey === 'desktop') {
        // Trigger an accidental upgrade trap.
        await input.tapLocator(buttonByText('Keep My Happiness'));
        await sleep(300);
        await shot('stage01-upgrade-trap');
        // Secret skip: focus the cancel link with Tab and press Enter.
        await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
        for (let i = 0; i < 8; i += 1) {
          await page.keyboard.press('Tab');
          const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
          if (label === 'cancel subscription') break;
        }
        await page.keyboard.press('Enter');
        return;
      }
      for (let i = 0; i < 3; i += 1) {
        await input.tapLocator(page.locator('[data-cancel]'));
        await sleep(450);
      }
    },

    'Confirm your cancellation': async () => {
      const canvas = page.locator('canvas').first();
      const c = await boxOf(canvas);
      const sx = c.width / 640;
      const sy = c.height / 320;
      const locate = () =>
        page.evaluate(() => {
          const cv = document.querySelector('canvas');
          const context = cv.getContext('2d');
          const dpr = cv.width / 640;
          const img = context.getImageData(0, 0, cv.width, cv.height).data;
          let minX = 1e9;
          let minY = 1e9;
          let maxX = -1;
          let maxY = -1;
          let n = 0;
          for (let y = 0; y < cv.height; y += 2) {
            for (let x = 0; x < cv.width; x += 2) {
              const i = (y * cv.width + x) * 4;
              const r = img[i];
              const g = img[i + 1];
              const b = img[i + 2];
              const isText =
                (Math.abs(r - 100) < 12 && Math.abs(g - 116) < 12 && Math.abs(b - 139) < 12) ||
                (Math.abs(r - 4) < 10 && Math.abs(g - 120) < 12 && Math.abs(b - 87) < 12);
              if (!isText) continue;
              const ly = y / dpr;
              if (ly > 120 && ly < 200 && x / dpr > 190 && x / dpr < 450) continue;
              n += 1;
              minX = Math.min(minX, x / dpr);
              maxX = Math.max(maxX, x / dpr);
              minY = Math.min(minY, y / dpr);
              maxY = Math.max(maxY, y / dpr);
            }
          }
          return n ? { x: (minX + maxX) / 2, y: (minY + maxY) / 2 } : null;
        });
      const moveTo = (x, y) =>
        input.move(c.x - c.width / 2 + Math.max(1, Math.min(639, x)) * sx, c.y - c.height / 2 + Math.max(1, Math.min(319, y)) * sy);

      if (touch) await input.press(c.x - c.width / 2 + 500 * sx, c.y - c.height / 2 + 280 * sy);
      let pos = await locate();
      for (let i = 0; i < 200; i += 1) {
        pos = await locate();
        if (!pos) break;
        if (pos.x < 115 && pos.y < 45) break;
        const ox = pos.x < 130 ? 0 : 150;
        const oy = pos.y < 60 ? 0 : 75;
        await moveTo(pos.x + ox + (ox ? 0 : 40), pos.y + oy + (oy ? 0 : 55));
        await sleep(20);
      }
      await moveTo((pos?.x ?? 95) + 60, (pos?.y ?? 25) + 60);
      await sleep(400);
      pos = await locate();
      await shot('stage02-cornered');
      if (!pos) return;
      const X = c.x - c.width / 2 + pos.x * sx;
      const Y = c.y - c.height / 2 + pos.y * sy;
      if (touch) {
        await input.release();
        await sleep(50);
        await input.tap(X, Y);
      } else {
        await page.mouse.click(X, Y);
      }
    },

    'Before you go, tell us why you are leaving': async () => {
      await input.tapLocator(page.locator('input[type="checkbox"]').first());
      const textarea = page.locator('textarea');
      await input.tapLocator(textarea);
      await page.keyboard.type('This service is too expensive and I want to cancel because I hate paying for it.');
      await input.tapLocator(buttonByText('Submit Feedback'));
    },

    'A Cancellation Specialist will be right with you.': async () => {
      const inputBox = page.locator('input[aria-label="Your position in the queue"]');
      await input.tapLocator(inputBox);
      await inputBox.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
      await page.keyboard.type('1');
      await page.keyboard.press('Enter');
      await sleep(200);
      await input.tapLocator(buttonByText('Proceed to Cancellation'));
    },

    'Verify your 10-digit mobile number to confirm cancellation.': async () => {
      const code = await page.evaluate(() => document.querySelector('[class*="code"][aria-label]')?.textContent?.trim() || '');
      const keypad = page.getByRole('button', { name: 'keypad', exact: true });
      await keypad.scrollIntoViewIfNeeded();
      const keypadHit = await keypad.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const describe = (x, y) => {
          const target = document.elementFromPoint(x, y);
          return target ? `${target.tagName}.${String(target.className).slice(0, 50)}` : 'none';
        };
        const hits = (x, y) => {
          const target = document.elementFromPoint(x, y);
          return Boolean(target && (target === el || el.contains(target)));
        };
        return {
          width: r.width,
          height: r.height,
          left: hits(cx - 20, cy),
          right: hits(cx + 20, cy),
          top: hits(cx, cy - 20),
          bottom: hits(cx, cy + 20),
          decoration: getComputedStyle(el).textDecorationLine,
          viewport: { width: window.innerWidth, height: window.innerHeight },
          center: { x: cx, y: cy },
          pseudo: { width: getComputedStyle(el, '::before').width, height: getComputedStyle(el, '::before').height, content: getComputedStyle(el, '::before').content },
          atPoints: [describe(cx - 20, cy), describe(cx + 20, cy), describe(cx, cy - 20), describe(cx, cy + 20)],
        };
      });
      log.push(`    keypad hitbox: ${JSON.stringify(keypadHit)}`);
      if (!(keypadHit.left && keypadHit.right && keypadHit.top && keypadHit.bottom)) {
        log.push('    FAIL keypad hitbox is smaller than 44x44');
        polishFailures.push('Stage 5 keypad hitbox is smaller than 44×44');
      }

      // Two unsuccessful slider attempts should make Synergy Sam mention the footer keypad.
      const slider = page.locator('input[type="range"]');
      const sliderBox = await slider.boundingBox();
      const mascotText = () => page.evaluate(() => document.querySelector('aside[aria-label^="Synergy Sam"]')?.textContent || '');
      const beforeHint = await mascotText();
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const fromX = sliderBox.x + sliderBox.width * (attempt === 0 ? 0.5 : 0.35);
        const toX = sliderBox.x + sliderBox.width * (attempt === 0 ? 0.35 : 0.62);
        const y = sliderBox.y + sliderBox.height / 2;
        await input.press(fromX, y);
        for (let i = 1; i <= 6; i += 1) {
          await input.move(fromX + ((toX - fromX) * i) / 6, y);
          await sleep(20);
        }
        await input.release(toX, y);
        await sleep(150);
      }
      const afterHint = await mascotText();
      const sliderValue = await slider.inputValue();
      log.push(`    stage 5 after two slider attempts: value=${sliderValue}; mascot="${afterHint.trim().slice(0, 180)}"; before="${beforeHint.trim().slice(0, 80)}"`);
      if (!/footer/i.test(afterHint) || !/keypad/i.test(afterHint)) {
        polishFailures.push(`Stage 5 mascot did not hint at the footer keypad after two slider attempts: ${afterHint}`);
      }
      await shot('stage05-slider-hint');

      await input.tapLocator(page.getByText('keypad', { exact: true }).first());
      await sleep(150);
      const field = page.locator('#phone-keypad');
      await input.tapLocator(field);
      await page.keyboard.type(code.replace(/\D/g, ''));
      await sleep(600);
    },

    'Cancellation Terms & Conditions': async () => {
      const terms = page.locator('[aria-label="Cancellation terms and conditions"]');
      const b = await boxOf(terms);
      let answered = false;
      let lockedAt100 = false;
      let sawUnlocked = false;
      for (let i = 0; i < 140; i += 1) {
        const state = await page.evaluate(() => {
          const label = [...document.querySelectorAll('span')].find((el) => /% read$/.test(el.textContent?.trim() || ''))?.textContent?.trim() || '';
          const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('I Have Read'));
          return { label, disabled: button ? button.disabled : null };
        });
        if (state.label.startsWith('100%') && state.disabled) lockedAt100 = true;
        if (state.disabled === false) {
          sawUnlocked = true;
          if (!state.label.startsWith('100%')) {
            polishFailures.push(`Stage 6 unlocked while progress showed ${state.label}`);
          }
        }
        const modal = page.locator('[aria-labelledby="attention-title"]');
        if (!answered && (await modal.isVisible().catch(() => false))) {
          await input.tapLocator(buttonByText('CloudSynergy Pro'));
          answered = true;
          await sleep(100);
          continue;
        }
        if (touch) {
          await cdp.send('Input.synthesizeScrollGesture', {
            x: b.x,
            y: b.y,
            yDistance: -140,
            speed: 2000,
            gestureSourceType: 'touch',
          });
        } else {
          await page.mouse.move(b.x, b.y);
          await page.mouse.wheel(0, 90);
        }
        await sleep(110);
        const enabled = await page.evaluate(
          () => ![...document.querySelectorAll('button')].find((button) => button.textContent?.includes('I Have Read'))?.disabled,
        );
        if (enabled) break;
      }
      const settled = await page.evaluate(() => {
        const label = [...document.querySelectorAll('span')].find((el) => /% read$/.test(el.textContent?.trim() || ''))?.textContent?.trim() || '';
        const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('I Have Read'));
        return { label, disabled: button ? button.disabled : null };
      });
      if (settled.label.startsWith('100%') && settled.disabled) lockedAt100 = true;
      // Wait longer than the drift delay to confirm the unlocked state stays latched.
      await sleep(1200);
      const latched = await page.evaluate(() => {
        const label = [...document.querySelectorAll('span')].find((el) => /% read$/.test(el.textContent?.trim() || ''))?.textContent?.trim() || '';
        const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('I Have Read'));
        const box = document.querySelector('[aria-label="Cancellation terms and conditions"]');
        return { label, disabled: button ? button.disabled : null, scrollTop: box?.scrollTop ?? null };
      });
      log.push(`    stage 6 unlock: sawUnlocked=${sawUnlocked} settled=${JSON.stringify(settled)} after 1.2s=${JSON.stringify(latched)} displayed100WhileDisabled=${lockedAt100}`);
      if (lockedAt100) polishFailures.push('Stage 6 displayed 100% while I Have Read & Accept was disabled');
      if (latched.disabled || !latched.label.startsWith('100%')) polishFailures.push(`Stage 6 did not stay unlocked at 100%: ${JSON.stringify(latched)}`);
      if (settled.scrollTop !== undefined && latched.scrollTop !== null && settled.scrollTop !== null) {
        // recorded below
      }
      await shot('stage06-unlocked');
      await input.tapLocator(buttonByText('I Have Read'));
    },

    'Press and HOLD for 4.2 seconds to confirm you hate productivity.': async () => {
      const b = await boxOf(page.locator('button[aria-label^="Press and hold"]'));
      const holdStart = Date.now();
      await input.press(b.x, b.y);
      const seen = { battery: null, restart: null, confetti: null };
      let confirmedAt = null;
      while (Date.now() - holdStart < 6000) {
        const visible = await page.evaluate(() => ({
          battery: [...document.querySelectorAll('[role="alert"]')].some((el) => /Low Battery/.test(el.textContent || '')),
          restart: Boolean(document.querySelector('[aria-labelledby="restart-title"]')),
          confetti: [...document.querySelectorAll('[role="status"]')].some((el) => /Done! Release now!/.test(el.textContent || '')),
          done: /Confirmed/.test(document.querySelector('button[aria-label^="Press and hold"]')?.textContent || ''),
        }));
        const t = Date.now() - holdStart;
        if (visible.battery && seen.battery === null) {
          seen.battery = t;
          await shot('stage07-battery');
        }
        if (visible.restart && seen.restart === null) {
          seen.restart = t;
          await shot('stage07-restart');
        }
        if (visible.confetti && seen.confetti === null) {
          seen.confetti = t;
          await shot('stage07-confetti');
        }
        if (visible.done) {
          confirmedAt = t;
          break;
        }
        await sleep(40);
      }
      const heldFor = Date.now() - holdStart;
      log.push(`    stage 7 distractions appeared at battery=${seen.battery}ms restart=${seen.restart}ms confetti=${seen.confetti}ms; confirmed at ${confirmedAt}ms; released after ${heldFor}ms`);
      if (confirmedAt === null) polishFailures.push('Stage 7 did not confirm the hold');
      // Keep holding briefly after confirmation so release cannot reset the stage.
      await sleep(150);
      if (seen.battery === null || seen.restart === null || seen.confetti === null) polishFailures.push(`Stage 7 missed a distraction: ${JSON.stringify(seen)}`);
      await input.release(b.x, b.y);
      await sleep(500);
    },

    'Chat with our retention team to cancel': async () => {
      const closeHit = await page.locator('[aria-label="Close chat and exit retention"]').evaluate((el) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const hits = (x, y) => {
          const target = document.elementFromPoint(x, y);
          return Boolean(target && (target === el || el.contains(target)));
        };
        // Probe just inside a 40×40 area centred on the ×.
        const d = 18;
        return {
          visual: { width: r.width, height: r.height },
          scale: getComputedStyle(document.documentElement).getPropertyValue('--target-scale') || getComputedStyle(el).transform,
          left: hits(cx - d, cy),
          right: hits(cx + d, cy),
          top: hits(cx, cy - d),
          bottom: hits(cx, cy + d),
          corners: [hits(cx - d, cy - d), hits(cx + d, cy - d), hits(cx - d, cy + d), hits(cx + d, cy + d)],
          hitAt: [
            [cx - d, cy],
            [cx + d, cy],
            [cx, cy - d],
            [cx, cy + d],
          ].map(([x, y]) => {
            const target = document.elementFromPoint(x, y);
            return target ? `${target.tagName}.${String(target.className).slice(0, 40)} label=${target.getAttribute('aria-label') || ''}` : 'none';
          }),
        };
      });
      log.push(`    stage 8 close hitbox: ${JSON.stringify(closeHit)}`);
      if (!(closeHit.left && closeHit.right && closeHit.top && closeHit.bottom)) {
        polishFailures.push(`Stage 8 close button hitbox is smaller than 40×40: ${JSON.stringify(closeHit)}`);
      }
      if (journey === 'desktop') {
        await input.tapLocator(buttonByText('I want to cancel'));
        await sleep(900);
        await input.tapLocator(page.locator('[aria-label="Close chat and exit retention"]'));
        return;
      }
      // Mobile uses the secret chat command.
      const field = page.locator('input[aria-label="Message to SynergyBot"]');
      await input.tapLocator(field);
      await page.keyboard.type('/sudo cancel');
      await input.tapLocator(page.locator('button[aria-label="Send message"]'));
      await sleep(800);
    },

    'Shred your cancellation token': async () => {
      const c = await boxOf(page.locator('canvas').first());
      const sx = c.width / 640;
      const sy = c.height / 360;
      const left = c.x - c.width / 2;
      const top = c.y - c.height / 2;
      const P = (x, y) => [left + x * sx, top + y * sy];
      const routes = [
        [[250, 60], [120, 80], [40, 120], [30, 180], [30, 240], [40, 290], [120, 300], [220, 290], [300, 275], [320, 268]],
        [[390, 60], [520, 80], [600, 120], [610, 180], [610, 240], [600, 290], [520, 300], [420, 290], [340, 275], [320, 268]],
        [[250, 60], [120, 80], [40, 120], [30, 180], [30, 240], [40, 290], [120, 300], [220, 290], [300, 275], [320, 268]],
      ];
      const labelBefore = await stageLabel(page);
      for (let attempt = 0; attempt < routes.length; attempt += 1) {
        if ((await stageLabel(page)) !== labelBefore) break;
        // Wait until a respawned token has returned to its starting position.
        await sleep(attempt === 0 ? 0 : 900);
        let [x, y] = P(320, 44);
        await input.press(x, y);
        for (const [tx, ty] of routes[attempt]) {
          const [ex, ey] = P(tx, ty);
          for (let i = 1; i <= 8; i += 1) {
            await input.move(x + ((ex - x) * i) / 8, y + ((ey - y) * i) / 8);
            await sleep(16);
          }
          x = ex;
          y = ey;
        }
        await sleep(150);
        await shot(`stage09-drag-attempt-${attempt + 1}`);
        await input.release(x, y);
        await sleep(1100);
        const speech = await page.evaluate(() => document.querySelector('aside[aria-label^="Synergy Sam"]')?.textContent || '');
        log.push(`    stage 9 attempt ${attempt + 1}: mascot says "${speech.trim().slice(0, 110)}"`);
      }
    },

    'Manage your retention preferences': async () => {
      await input.tapLocator(page.locator('button[class*="here"]').first());
      await sleep(1300);
      await shot('stage10-cascade');
      await input.tapLocator(buttonByText('Continue'));
    },

    'Final security check': async () => {
      if (journey === 'desktop') {
        // Second accidental upgrade trap.
        await input.tapLocator(buttonByText("I'm Happy With CloudSynergy"));
        await sleep(300);
        await shot('stage11-upgrade-trap');
      }
      // The mute toggle also has aria-pressed, so restrict the selector to CAPTCHA tiles that contain an image.
      const tile = page.locator('button[aria-pressed]:has(img)').first();
      const selected = await input.tapLocator(tile);
      log.push(`    tile tap hit ${selected.hit} at ${Math.round(selected.x)},${Math.round(selected.y)}`);
      await sleep(100);
      await input.tapLocator(buttonByText('Verify'));
      await sleep(200);
      await shot('stage11-failed');
      await page.screenshot({ path: path.join(dir, 'stage11-failed-viewport.png') });
      const selectedCount = await page.locator('button[aria-pressed="true"]:has(img)').count();
      log.push(`    captcha tiles selected after failed verification: ${selectedCount}`);
      const stickyCount = await page.locator('header').count();
      log.push(`    header elements in DOM: ${stickyCount}`);
      const deselect = await input.tapLocator(tile);
      log.push(`    tile deselect hit ${deselect.hit} at ${Math.round(deselect.x)},${Math.round(deselect.y)}; mute=${await page.evaluate(() => document.querySelector('button[aria-label*="sound"]')?.getAttribute('aria-label'))}`);
      await sleep(100);
      const skip = await input.tapLocator(buttonByText('Skip / None of these'));
      log.push(`    skip tap hit ${skip.hit} at ${Math.round(skip.x)},${Math.round(skip.y)}`);
    },

    'We need to process your feelings first': async () => {
      const modals = page.locator('[data-guilt-modal]:not([aria-hidden="true"])');
      let remaining = await modals.count();
      for (let round = 0; round < 6 && remaining > 0; round += 1) {
        const modal = modals.first();
        const header = modal.locator('header').first();
        const box = await header.boundingBox();
        if (!box) break;
        const cx = box.x + box.width * 0.4;
        const cy = box.y + box.height / 2;
        const endX = cx + (round % 2 === 0 ? 170 : -170);
        await input.press(cx, cy);
        for (let step = 1; step <= 12; step += 1) {
          await input.move(cx + ((endX - cx) * step) / 12, cy);
          await sleep(18);
        }
        await input.release(endX, cy);
        await sleep(350);
        remaining = await modals.count();
      }
      await shot('stage12-guilt-cleared');
      await input.tapLocator(buttonByText('Confirm Cancellation'));
    },

    'Schedule your mandatory exit interview': async () => {
      await page.locator('select[aria-label="Timezone"]').selectOption('self-serve');
      await sleep(450);
      await shot('stage13-exit-self-serve');
      await input.tapLocator(buttonByText('Cancel Without Empathy'));
    },

    'Tear up your subscription certificate': async () => {
      const scissors = page.locator('button[aria-label^="Scissors handle"]');
      await scissors.scrollIntoViewIfNeeded();
      const sc = await scissors.boundingBox();
      const ticket = await page.evaluate(() => {
        const el = document.querySelector('button[aria-label^="Scissors handle"]').closest('[class*="ticket"]');
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, height: r.height };
      });
      const x = sc.x + sc.width / 2;
      const startY = sc.y + sc.height / 2;
      const viewport = page.viewportSize();
      const endY = Math.min(ticket.bottom + 20, viewport.height - 4);
      await input.press(x, startY);
      const steps = 60;
      for (let i = 1; i <= steps; i += 1) {
        await input.move(x, startY + ((endY - startY) * i) / steps);
        await sleep(30);
        if (i === 25) await shot('stage12-mid');
      }
      log.push(`    tear progress before release: ${await page.evaluate(() => document.querySelector('[class*=percent]')?.textContent)}`);
      await input.release(x, endY);
      await sleep(500);
      await shot('stage12-torn');
      await sleep(1700);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Journeys                                                            */
/* ------------------------------------------------------------------ */

const SPOILER_WORDS = [
  'Button Swap',
  'Magnetic',
  'Gaslight',
  'Support Queue',
  'Phone',
  'Terms',
  'Hold to Confirm',
  'Chatbot',
  'Gravity',
  'Labyrinth',
  'CAPTCHA',
  'Guilt',
  'Exit Interview',
  'Timezone',
  'Tear',
  'keypad',
  '/sudo',
  'Skip / None',
];

function playtestOutDir() {
  return globalThis.__PLAYTEST_OUT ?? path.join(ROOT, 'playtest-artifacts', 'iter-1');
}

async function runJourney(browser, baseUrl, options) {
  const { name, journey, width, height, touch, mode } = options;
  const dir = path.join(playtestOutDir(), name);
  fs.mkdirSync(dir, { recursive: true });
  const log = [];
  const bucket = {
    currentStage: 'landing',
    consoleErrors: [],
    pageErrors: [],
    failedResponses: [],
    requests: 0,
  };
  const result = {
    name,
    journey,
    viewport: `${width}x${height}`,
    mode,
    stages: [],
    checks: {},
    failures: [],
    log,
  };
  const polishFailures = [];

  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: touch ? 2 : 1,
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  });
  const page = await context.newPage();
  attachDiagnostics(page, bucket);
  const cdp = await context.newCDPSession(page);
  const input = makeInput(page, cdp, touch);

  let shotIndex = 0;
  const shot = async (label) => {
    shotIndex += 1;
    const file = path.join(dir, `${String(shotIndex).padStart(2, '0')}-${label}.png`);
    await page.screenshot({ path: file, fullPage: true });
    return file;
  };

  const fail = (message) => {
    result.failures.push(message);
    log.push(`FAIL: ${message}`);
  };

  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await shot('landing');

    const landing = await page.evaluate(() => {
      const h1 = document.querySelector('h1')?.getBoundingClientRect();
      const cta = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Start Speedrun'))?.getBoundingClientRect();
      return {
        headline: h1 ? { top: h1.top, bottom: h1.bottom } : null,
        cta: cta ? { top: cta.top, bottom: cta.bottom } : null,
        viewportHeight: window.innerHeight,
        scrollY: window.scrollY,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });
    const aboveFold = Boolean(
      landing.headline &&
        landing.cta &&
        landing.headline.top >= 0 &&
        landing.headline.bottom <= landing.viewportHeight &&
        landing.cta.top >= 0 &&
        landing.cta.bottom <= landing.viewportHeight,
    );
    result.checks.landing = { ...landing, aboveFold };
    log.push(`Landing: headline bottom=${Math.round(landing.headline?.bottom ?? -1)}, CTA bottom=${Math.round(landing.cta?.bottom ?? -1)}, viewport=${landing.viewportHeight}, aboveFold=${aboveFold}`);
    if (touch && !aboveFold) fail('Mobile landing headline or primary CTA is below the fold');
    const landingAudit = await pageAudit(page);
    const landingGuard = await page.evaluate(() => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
    result.checks.unloadGuardOnLanding = landingGuard;
    log.push(`beforeunload on landing prevented: ${landingGuard}`);
    if (landingGuard) fail('beforeunload confirmation is active on the Landing screen');
    if (landingAudit.brokenImages.length) fail(`Landing broken images: ${landingAudit.brokenImages.join(', ')}`);
    if (landingAudit.overflowX) fail('Landing has horizontal overflow');

    await input.tapLocator(page.locator('button', { hasText: mode === 'daily' ? 'Daily Gauntlet' : 'Start Speedrun' }).first());
    await page.waitForSelector('section h1', { timeout: 5000 });
    await sleep(300);

    if (mode === 'daily') {
      const label = await stageLabel(page);
      result.checks.dailyLabel = label;
      log.push(`Daily label: ${label}`);
      if (!/Daily · /.test(label) || !/of 5/.test(label)) fail(`Daily Gauntlet label missing modifier or stage count: ${label}`);
    }

    const solvers = buildSolvers({ page, input, touch, journey, shot, log, cdp, dir, polishFailures });

    const unloadGuard = () =>
      page.evaluate(() => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      });
    const guardDuringRun = await unloadGuard();
    result.checks.unloadGuardDuringRun = guardDuringRun;
    log.push(`beforeunload during run prevented: ${guardDuringRun}`);
    if (!guardDuringRun) polishFailures.push('beforeunload confirmation is missing while the run is in progress');
    const mascotsSeen = [];

    for (let n = 0; n < 14; n += 1) {
      if (await receiptOpen(page)) break;
      await dismissOfferIfPresent(page, input, log);
      const h = await heading(page);
      const label = await stageLabel(page);
      bucket.currentStage = `${label} / ${h}`;
      const audit = await pageAudit(page);
      if (audit.mascot) mascotsSeen.push(audit.mascot.src.split('/').pop());
      const stageRecord = {
        index: n + 1,
        label,
        heading: h,
        mascot: audit.mascot?.src.split('/').pop() ?? null,
        stress: audit.stress,
        plan: audit.plan,
        timer: audit.timer,
        overflowX: audit.overflowX,
        brokenImages: audit.brokenImages,
        canvases: audit.canvases,
        mute: audit.mute,
      };
      result.stages.push(stageRecord);
      log.push(`${label} :: ${h} :: mascot=${stageRecord.mascot} stress=${audit.stress} plan=${audit.plan.join(' / ')} timer=${audit.timer} mute=${audit.mute}`);
      await shot(`stage-${String(n + 1).padStart(2, '0')}`);

      if (audit.overflowX) fail(`${label}: horizontal overflow (scrollWidth ${audit.scrollWidth} > ${audit.innerWidth}) ${audit.overflowing.join('; ')}`);
      if (audit.brokenImages.length) fail(`${label}: broken images ${audit.brokenImages.join(', ')}`);
      for (const canvas of audit.canvases) {
        if (canvas.blank) fail(`${label}: blank canvas ${canvas.label}`);
      }

      const solver = solvers[h];
      if (!solver) {
        fail(`${label}: no solver for heading "${h}"`);
        break;
      }
      const started = Date.now();
      let timedOut = false;
      const timeout = new Promise((resolve) =>
        setTimeout(() => {
          timedOut = true;
          resolve();
        }, STAGE_TIMEOUT_MS),
      );
      const play = (async () => {
        try {
          await solver();
        } catch (error) {
          log.push(`    solver error: ${error.message}`);
        }
        const deadline = started + STAGE_TIMEOUT_MS;
        while (Date.now() < deadline) {
          if (await receiptOpen(page)) return true;
          if ((await stageLabel(page)) !== label) return true;
          await dismissOfferIfPresent(page, input, log);
          await sleep(100);
        }
        return false;
      })();
      await Promise.race([play, timeout]);
      const advanced = (await receiptOpen(page)) || (await stageLabel(page)) !== label;
      stageRecord.durationMs = Date.now() - started;
      stageRecord.completed = advanced && !timedOut;
      log.push(`  -> ${stageRecord.completed ? 'completed' : 'STUCK'} in ${stageRecord.durationMs}ms`);
      if (!stageRecord.completed) {
        fail(`${label} (${h}) did not complete within ${STAGE_TIMEOUT_MS}ms`);
        await shot('stuck');
        break;
      }
      await sleep(250);
    }

    result.checks.mascotsSeen = mascotsSeen;

    // Receipt
    await page.waitForSelector('[role="dialog"][aria-labelledby="receipt-title"]', { timeout: 8000 }).catch(() => fail('Receipt modal did not appear'));
    if (await receiptOpen(page)) {
      await page.evaluate(() => document.fonts.ready);
      await sleep(1400);
      bucket.currentStage = 'receipt';
      await shot('receipt-modal');
      await page.screenshot({ path: path.join(dir, 'receipt-modal-viewport.png') });
      await page.locator('button', { hasText: 'Speedrun Again' }).first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(dir, 'receipt-actions-viewport.png') });
      await page.evaluate(() => {
        document.querySelector('[role="dialog"][aria-labelledby="receipt-title"]')?.scrollTo({ top: 0 });
        document.querySelectorAll('*').forEach((el) => {
          if (el.scrollTop > 0 && el.closest('[role="dialog"]')) el.scrollTop = 0;
        });
        window.scrollTo(0, 0);
      });
      const receiptAudit = await pageAudit(page);
      const receiptCanvas = receiptAudit.canvases.find((canvas) => /receipt/i.test(canvas.label));
      result.checks.receiptCanvas = receiptCanvas ?? null;
      if (!receiptCanvas) fail('Receipt canvas missing');
      else {
        if (receiptCanvas.blank) fail('Receipt canvas is blank');
        if (receiptCanvas.width !== 880 || receiptCanvas.height !== 1592) fail(`Receipt canvas size ${receiptCanvas.width}x${receiptCanvas.height}, expected 880x1592`);

      const receiptGuard = await page.evaluate(() => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      });
      result.checks.unloadGuardOnReceipt = receiptGuard;
      log.push(`beforeunload on receipt prevented: ${receiptGuard}`);
      if (receiptGuard) fail('beforeunload confirmation is active on the Receipt modal');

      const splitsSummary = page.locator('summary', { hasText: 'View Per-Stage Splits' });
      if ((await splitsSummary.count()) === 0) {
        fail('Receipt modal is missing "View Per-Stage Splits"');
      } else {
        const initiallyOpen = await page.locator('details:has(summary)').filter({ hasText: 'View Per-Stage Splits' }).evaluate((el) => el.open);
        await input.tapLocator(splitsSummary);
        await sleep(200);
        const splitRows = await page.evaluate(() =>
          [...document.querySelectorAll('details table tbody tr')].map((row) => [...row.cells].map((cell) => cell.textContent?.trim() || '')),
        );
        const openAfter = await page.locator('details').filter({ hasText: 'View Per-Stage Splits' }).evaluate((el) => el.open);
        result.checks.splits = { initiallyOpen, openAfter, rows: splitRows };
        log.push(`Per-stage splits: initiallyOpen=${initiallyOpen} openAfter=${openAfter} rows=${JSON.stringify(splitRows)}`);
        const expectedRows = mode === 'daily' ? 5 : 14;
        if (initiallyOpen) fail('Per-stage splits table was open before it was requested');
        if (!openAfter) fail('Per-stage splits table did not open');
        if (splitRows.length !== expectedRows) fail(`Per-stage splits table has ${splitRows.length} rows, expected ${expectedRows}`);
        if (splitRows.some((row) => !/^\d{2}:\d{2}\.\d{2}$/.test(row[1] || '') || !/[🟩🟨💡⚡]/u.test(row[2] || ''))) {
          fail('Per-stage splits table is missing a split time or outcome icon');
        }
        if (mode === 'campaign') {
          const order = splitRows.map((row) => Number((row[0] || '').replace(/\D/g, '')));
          if (order.some((value, index) => value !== index + 1)) fail(`Campaign stage order changed: ${order.join(',')}`);
        }
        await splitsSummary.scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(dir, 'receipt-splits-viewport.png') });
      }
        const dataUrl = await page.evaluate(() => document.querySelector('canvas[role="img"]')?.toDataURL('image/png') || '');
        if (dataUrl) fs.writeFileSync(path.join(dir, 'thermal-receipt.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));
      }
      if (receiptAudit.brokenImages.length) fail(`Receipt broken images: ${receiptAudit.brokenImages.join(', ')}`);
      if (receiptAudit.overflowX) fail('Receipt modal has horizontal overflow');
      result.checks.receiptMascot = receiptAudit.mascot;

      const modalText = await page.locator('[role="dialog"][aria-labelledby="receipt-title"]').innerText();
      result.checks.receiptText = modalText;
      const shareShown = await page.locator('pre[aria-label="Spoiler-free share text"]').innerText();

      const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
      await input.tapLocator(buttonByTextSafe(page, 'Download PNG'));
      const download = await downloadPromise;
      if (download) {
        const target = path.join(dir, download.suggestedFilename());
        await download.saveAs(target);
        result.checks.download = { file: download.suggestedFilename(), bytes: fs.statSync(target).size };
      } else {
        fail('Download PNG did not produce a download');
      }

      await input.tapLocator(buttonByTextSafe(page, 'Copy Spoiler-Free Share Text'));
      await sleep(300);
      const clipboard = await page.evaluate(() => navigator.clipboard.readText().catch(() => null));
      const copyStatus = await page.locator('[role="dialog"] [role="status"]').innerText().catch(() => '');
      const share = clipboard || shareShown;
      const shareProblems = [];
      if (/undefined|NaN/.test(share)) shareProblems.push('contains undefined or NaN');
      for (const word of SPOILER_WORDS) if (share.toLowerCase().includes(word.toLowerCase())) shareProblems.push(`spoiler "${word}"`);
      const lines = share.split('\n');
      if (lines.length !== 5) shareProblems.push(`expected 5 lines, got ${lines.length}`);
      if (!/^⏱️ Time: \d{2}:\d{2}\.\d{2} \| Rank: (S\+|S|A|B|C)$/.test(lines[1] || '')) shareProblems.push(`time/rank line malformed: ${lines[1]}`);
      if (!/^[🟩🟨💡⚡]+$/u.test(lines[2] || '')) shareProblems.push(`stage grid malformed: ${lines[2]}`);
      result.checks.share = { text: share, clipboardMatched: clipboard === shareShown, copyStatus, problems: shareProblems };
      log.push(`Share text:\n${share}`);
      log.push(`Copy status: ${copyStatus}`);
      if (shareProblems.length) fail(`Share text problems: ${shareProblems.join('; ')}`);
      if (clipboard !== null && clipboard !== shareShown) fail('Clipboard contents differ from displayed share text');
      if (!/copied/i.test(copyStatus)) fail(`Copy status did not confirm: "${copyStatus}"`);

      const storage = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)])));
      result.checks.storage = storage;
      const upgradesMatch = modalText.match(/Accidental upgrades:\s*(\d+)/);
      result.checks.accidentalUpgrades = upgradesMatch ? Number(upgradesMatch[1]) : null;

      if (journey === 'desktop' && mode === 'campaign') {
        if ((result.checks.accidentalUpgrades ?? 0) < 2) fail(`Expected at least 2 accidental upgrades, got ${result.checks.accidentalUpgrades}`);
        if (!share.includes('⚡')) fail('Secret skip was not recorded in the share grid');
        if (!/₹(4,999|19,999|49,999)\/mo/.test(modalText) && !receiptAudit.plan.some((p) => /₹(4,999|19,999|49,999)/.test(p))) {
          fail('Plan did not escalate after accidental upgrades');
        }
        if (!storage['please-stay:pb:campaign']) fail('Campaign personal best was not saved');
        const uniqueMascots = new Set(mascotsSeen.map((src) => src.replace(/-[^-]+$/, '')));
        result.checks.uniqueMascots = [...uniqueMascots];
        if (!mascotsSeen.some((src) => src.startsWith('sam-01'))) fail('Mascot sam-01 was not shown');
        if (!receiptAudit.mascot?.src.includes('sam-06')) {
          const defeated = await page.evaluate(() => [...document.images].some((img) => (img.currentSrc || img.src).includes('sam-06')));
          if (!defeated) fail('Defeated mascot sam-06 was not shown on the receipt');
        }

        // Speedrun Again resets state without reloading.
        await page.evaluate(() => {
          window.__playtestMarker = 'same-document';
        });
        const beforeReset = await pageAudit(page);
        await input.tapLocator(buttonByTextSafe(page, 'Speedrun Again'));
        await sleep(60);
        const reset = await page.evaluate(() => {
          const shell = document.querySelector('[style*="--stress-level"]');
          const mascot = document.querySelector('aside[aria-label^="Synergy Sam"] img');
          return {
            marker: window.__playtestMarker || null,
            timer: document.querySelector('[role="timer"]')?.textContent?.trim() || null,
            plan: [...document.querySelectorAll('*')]
              .filter((el) => el.children.length === 0 && /₹[\d,]+\/mo/.test(el.textContent || ''))
              .map((el) => el.textContent.trim()),
            stress: shell ? getComputedStyle(shell).getPropertyValue('--stress-level').trim() : null,
            mascot: mascot?.getAttribute('src') || null,
            receiptOpen: Boolean(document.querySelector('[aria-labelledby="receipt-title"]')),
            heading: document.querySelector('section h1')?.textContent?.trim() || '',
            stage: document.querySelector('[class*="stageTag"]')?.textContent?.trim() || '',
            toasts: document.querySelectorAll('[class*="toast"]').length,
          };
        });
        result.checks.reset = { before: { timer: beforeReset.timer, plan: beforeReset.plan, stress: beforeReset.stress }, after: reset };
        await shot('after-speedrun-again');
        log.push(`Reset: ${JSON.stringify(reset)}`);
        if (reset.marker !== 'same-document') fail('Speedrun Again reloaded the page');
        if (!/^00:00\.\d{2}$/.test(reset.timer || '') || Number((reset.timer || '1').split('.')[1]) > 50) fail(`Timer did not reset: ${reset.timer}`);
        if (!reset.plan.some((p) => p.includes('₹999/mo')) || reset.plan.some((p) => /₹(4,999|19,999|49,999)/.test(p))) fail(`Plan did not reset to ₹999/mo: ${reset.plan.join(', ')}`);
        if (Number(reset.stress) !== 0) fail(`Stress level did not reset: ${reset.stress}`);
        if (!reset.mascot?.includes('sam-01')) fail(`Mascot did not reset to sam-01: ${reset.mascot}`);
        if (reset.receiptOpen) fail('Receipt modal stayed open after Speedrun Again');
        if (!/Stage 1 of 14/.test(reset.stage)) fail(`Replay did not return to stage 1: ${reset.stage}`);
      }

      if (mode === 'daily') {
        const today = await page.evaluate(() => {
          const d = new Date();
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        });
        const key = `please-stay:pb:daily:${today}`;
        if (!storage[key]) fail(`Daily personal best missing at ${key}`);
        if (!modalText.includes(`Daily ${today}`)) fail('Receipt share text does not show the daily date');
        if (result.stages.length !== 5) fail(`Daily run had ${result.stages.length} stages, expected 5`);
        result.checks.dailyBestKey = key;
      }
    }
  } catch (error) {
    fail(`Unhandled error: ${error.stack || error.message}`);
    await shot('error').catch(() => {});
  } finally {
    result.diagnostics = {
      requests: bucket.requests,
      consoleErrors: bucket.consoleErrors,
      pageErrors: bucket.pageErrors,
      failedResponses: bucket.failedResponses,
    };
    if (bucket.consoleErrors.length) fail(`${bucket.consoleErrors.length} console error(s)`);
    if (bucket.pageErrors.length) fail(`${bucket.pageErrors.length} uncaught page error(s)`);
    if (bucket.failedResponses.length) fail(`${bucket.failedResponses.length} failed network response(s)`);
    for (const problem of polishFailures) fail(problem);
    await context.close();
  }

  result.passed = result.failures.length === 0;
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(result, null, 2));
  return result;
}

function buttonByTextSafe(page, text) {
  return page.locator('button', { hasText: text }).first();
}

async function main() {
  const iteration = process.argv[2] || '1';
  const out = path.join(ROOT, 'playtest-artifacts', `iter-${iteration}`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  globalThis.__PLAYTEST_OUT = out;
  globalThis.__PLAYTEST_ITERATION = iteration;

  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}/`;
  const preview = startPreview(port);
  let browser;
  const shutdown = () => {
    preview.stop();
  };
  process.on('exit', shutdown);
  process.on('SIGINT', () => {
    shutdown();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    shutdown();
    process.exit(143);
  });

  const results = [];
  try {
    waitForServer.lastOutput = preview.output;
    preview.child.on('exit', (code, signal) => {
      console.error(`Preview server exited: code=${code} signal=${signal}\n${preview.output()}`);
    });
    await waitForServer(baseUrl);
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    results.push(
      await runJourney(browser, baseUrl, { name: 'desktop', journey: 'desktop', width: 1440, height: 900, touch: false, mode: 'campaign' }),
    );
    results.push(
      await runJourney(browser, baseUrl, { name: 'mobile', journey: 'mobile', width: 375, height: 812, touch: true, mode: 'campaign' }),
    );
    results.push(
      await runJourney(browser, baseUrl, { name: 'daily', journey: 'desktop', width: 1440, height: 900, touch: false, mode: 'daily' }),
    );
  } finally {
    if (browser) await browser.close().catch(() => {});
    preview.stop();
  }

  const summary = {
    iteration,
    journeys: results.map((r) => ({
      name: r.name,
      passed: r.passed,
      stagesCompleted: r.stages.filter((s) => s.completed).length,
      stagesSeen: r.stages.length,
      failures: r.failures,
      requests: r.diagnostics.requests,
      consoleErrors: r.diagnostics.consoleErrors.length,
      pageErrors: r.diagnostics.pageErrors.length,
      failedResponses: r.diagnostics.failedResponses.length,
    })),
  };
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2));

  for (const r of results) {
    console.log(`\n===== ${r.name} (${r.viewport}, ${r.mode}) =====`);
    console.log(r.log.join('\n'));
    console.log(`diagnostics: requests=${r.diagnostics.requests} consoleErrors=${JSON.stringify(r.diagnostics.consoleErrors)} pageErrors=${JSON.stringify(r.diagnostics.pageErrors)} failed=${JSON.stringify(r.diagnostics.failedResponses)}`);
    console.log(`checks: landing=${JSON.stringify(r.checks.landing)} upgrades=${r.checks.accidentalUpgrades} download=${JSON.stringify(r.checks.download)} share=${JSON.stringify(r.checks.share?.problems)} receiptCanvas=${JSON.stringify(r.checks.receiptCanvas)}`);
    console.log(`storage: ${JSON.stringify(r.checks.storage)}`);
    console.log(r.passed ? 'RESULT: PASS' : `RESULT: FAIL\n - ${r.failures.join('\n - ')}`);
  }
  console.log('\n===== SUMMARY =====');
  console.log(JSON.stringify(summary, null, 2));
  const ok = results.length === 3 && results.every((r) => r.passed);
  process.exitCode = ok ? 0 : 1;
}

const isPlaytestCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

export {
  ROOT,
  STAGE_TIMEOUT_MS,
  sleep,
  freePort,
  waitForServer,
  startPreview,
  makeInput,
  boxOf,
  heading,
  stageLabel,
  receiptOpen,
  dismissOfferIfPresent,
  buildSolvers,
  runJourney,
  buttonByTextSafe,
};

if (isPlaytestCli) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
