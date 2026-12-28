import { useEffect, useRef } from 'react';
import { Magnet } from 'lucide-react';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';

const LOGICAL_W = 640;
const LOGICAL_H = 320;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function inside(rect: Rect, x: number, y: number, pad = 0) {
  return x >= rect.x - pad && x <= rect.x + rect.w + pad && y >= rect.y - pad && y <= rect.y + rect.h + pad;
}

export default function Stage02MagneticEvasion({ dailyModifier, onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef({ onComplete, onTrapTriggered, onMascotSpeak });
  callbacks.current = { onComplete, onTrapTriggered, onMascotSpeak };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = dailyModifier === 'tiny_targets' ? 0.85 : 1;
    const forceMultiplier = dailyModifier === 'double_drift' ? 1.7 : 1;
    const btnW = 190 * scale;
    const btnH = 50 * scale;
    const decoy: Rect = { x: LOGICAL_W / 2 - 125, y: LOGICAL_H / 2 - 36, w: 250, h: 72 };

    const button = { x: LOGICAL_W / 2 - btnW / 2, y: 34, vx: 0, vy: 0 };
    const pointer = { x: -1000, y: -1000, active: false, type: 'mouse' };
    let completed = false;
    let frame = 0;
    let lastTime = performance.now();
    let lastTrapAt = 0;
    let corneredSince = 0;
    let spokeCorner = false;
    let dpr = 1;
    let pinnedUntil = 0;
    let pinCooldownUntil = 0;
    const pinMsFor = () => (pointer.type === 'touch' ? 1500 : 1200);
    const PIN_SPEED = 45;
    const EDGE_MARGIN = 10;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(LOGICAL_W * dpr);
      canvas.height = Math.round(LOGICAL_H * dpr);
    };
    resize();

    const toLogical = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * LOGICAL_W,
        y: ((event.clientY - rect.top) / rect.height) * LOGICAL_H,
      };
    };

    const buttonRect = (): Rect => ({ x: button.x, y: button.y, w: btnW, h: btnH });

    const isCornered = () => {
      const slack = pointer.type === 'touch' ? 12 : 6;
      const nearLeft = button.x <= slack;
      const nearRight = button.x + btnW >= LOGICAL_W - slack;
      const nearTop = button.y <= slack;
      const nearBottom = button.y + btnH >= LOGICAL_H - slack;
      return (nearLeft || nearRight) && (nearTop || nearBottom);
    };

    const isNearWall = () => {
      const nearLeft = button.x <= EDGE_MARGIN;
      const nearRight = button.x + btnW >= LOGICAL_W - EDGE_MARGIN;
      const nearTop = button.y <= EDGE_MARGIN;
      const nearBottom = button.y + btnH >= LOGICAL_H - EDGE_MARGIN;
      return nearLeft || nearRight || nearTop || nearBottom;
    };

    const isPinned = () => performance.now() < pinnedUntil;

    const complete = () => {
      if (completed) return;
      completed = true;
      sound.play('stage');
      callbacks.current.onComplete({});
    };

    const triggerDecoy = () => {
      const now = performance.now();
      if (now - lastTrapAt < 900) return;
      lastTrapAt = now;
      sound.play('jingle');
      callbacks.current.onTrapTriggered('upgrade');
      callbacks.current.onMascotSpeak('Pro Max! Excellent taste. The cancellation button is still… around.');
    };

    const onMove = (event: PointerEvent) => {
      const p = toLogical(event);
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.type = event.pointerType;
      if (event.pointerType === 'touch') {
        // Touch-and-drag acts as the repulsor only while a finger is down.
        if (event.buttons === 0 && event.pressure === 0 && !pointer.active) return;
      } else {
        pointer.active = true;
      }
    };

    const onDown = (event: PointerEvent) => {
      event.preventDefault();
      const p = toLogical(event);
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.type = event.pointerType;
      pointer.active = true;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* capture unsupported */
      }

      if (inside(decoy, p.x, p.y)) {
        triggerDecoy();
        return;
      }

      const speed = Math.hypot(button.vx, button.vy);
      const cornered = isCornered();
      const pinned = isPinned();
      const basePadding = event.pointerType === 'touch' ? 34 : 8;
      // While the button is pinned, the click area grows on every side.
      const padding = pinned ? basePadding + 16 : cornered || speed < 48 ? basePadding : 0;
      const rect = buttonRect();
      if (inside(rect, p.x, p.y, padding) && (pinned || cornered || speed < 60)) {
        complete();
      }
    };

    const onUp = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        pointer.active = false;
        pointer.x = -1000;
        pointer.y = -1000;
      }
    };

    const onLeave = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') {
        pointer.active = false;
        pointer.x = -1000;
        pointer.y = -1000;
      }
    };

    // Keyboard: arrow keys steer a virtual repulsor, Enter/Space clicks it.
    const onKey = (event: KeyboardEvent) => {
      const stepSize = event.shiftKey ? 30 : 14;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-stepSize, 0],
        ArrowRight: [stepSize, 0],
        ArrowUp: [0, -stepSize],
        ArrowDown: [0, stepSize],
      };
      const move = moves[event.key];
      if (move) {
        event.preventDefault();
        if (!pointer.active || pointer.x < 0) {
          pointer.x = LOGICAL_W / 2;
          pointer.y = 60;
        }
        pointer.active = true;
        pointer.type = 'keyboard';
        pointer.x = Math.max(0, Math.min(LOGICAL_W, pointer.x + move[0]));
        pointer.y = Math.max(0, Math.min(LOGICAL_H, pointer.y + move[1]));
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (inside(decoy, pointer.x, pointer.y)) {
          triggerDecoy();
          return;
        }
        const speed = Math.hypot(button.vx, button.vy);
        const cornered = isCornered();
        const pinned = isPinned();
        if (inside(buttonRect(), pointer.x, pointer.y, pinned ? 42 : 28) && (pinned || cornered || speed < 60)) complete();
      }
    };
    canvas.addEventListener('keydown', onKey);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 1 / 30);
      lastTime = now;

      const cx = button.x + btnW / 2;
      const cy = button.y + btnH / 2;
      const pinnedNow = now < pinnedUntil;

      if (pinnedNow) {
        button.vx = 0;
        button.vy = 0;
      }

      if (pointer.active && !completed && !pinnedNow) {
        // Distance from pointer to the nearest point on the button.
        const nx = Math.max(button.x, Math.min(pointer.x, button.x + btnW));
        const ny = Math.max(button.y, Math.min(pointer.y, button.y + btnH));
        let dx = nx - pointer.x;
        let dy = ny - pointer.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 1) {
          dx = cx - pointer.x;
          dy = cy - pointer.y;
          dist = Math.max(Math.hypot(dx, dy), 1);
        }
        const touchBoost = pointer.type === 'touch' ? 1.22 : 1;
        const influence = pointer.type === 'touch' ? 220 : 190;
        if (dist < influence) {
          // Inverse-square repulsion F = k / d², softened near zero.
          const k = 2_600_000 * forceMultiplier * touchBoost;
          const force = Math.min(k / (dist * dist + 400), 5200 * forceMultiplier * touchBoost);
          const ux = dist < 1 ? 1 : dx / dist;
          const uy = dist < 1 ? 0 : dy / dist;
          // Spring-like acceleration away from the pointer.
          button.vx += ux * force * dt;
          button.vy += uy * force * dt;
        }
      }

      // Damping (spring-damper).
      const damping = Math.pow(0.02, dt);
      button.vx *= damping;
      button.vy *= damping;
      const maxSpeed = pointer.type === 'touch' ? 380 : 520;
      const speed = Math.hypot(button.vx, button.vy);
      if (speed > maxSpeed) {
        const scale = maxSpeed / speed;
        button.vx *= scale;
        button.vy *= scale;
      }

      button.x += button.vx * dt;
      button.y += button.vy * dt;

      // Walls with friction: contact slows the button so it can be cornered.
      const maxX = LOGICAL_W - btnW;
      const maxY = LOGICAL_H - btnH;
      let wallContact = false;
      if (button.x < 0) {
        button.x = 0;
        button.vx = Math.abs(button.vx) * 0.15;
        wallContact = true;
      } else if (button.x > maxX) {
        button.x = maxX;
        button.vx = -Math.abs(button.vx) * 0.15;
        wallContact = true;
      }
      if (button.y < 0) {
        button.y = 0;
        button.vy = Math.abs(button.vy) * 0.15;
        wallContact = true;
      } else if (button.y > maxY) {
        button.y = maxY;
        button.vy = -Math.abs(button.vy) * 0.15;
        wallContact = true;
      }
      if (wallContact) {
        const friction = Math.pow(0.002, dt);
        button.vx *= friction;
        button.vy *= friction;
      }

      // Keep the button from hiding underneath the decoy.
      const r = buttonRect();
      const overlapX = Math.min(r.x + r.w, decoy.x + decoy.w) - Math.max(r.x, decoy.x);
      const overlapY = Math.min(r.y + r.h, decoy.y + decoy.h) - Math.max(r.y, decoy.y);
      if (overlapX > 0 && overlapY > 0) {
        if (overlapX < overlapY) {
          button.x += cx < decoy.x + decoy.w / 2 ? -overlapX : overlapX;
          button.vx *= -0.3;
        } else {
          button.y += cy < decoy.y + decoy.h / 2 ? -overlapY : overlapY;
          button.vy *= -0.3;
        }
      }

      const pinSpeedLimit = pointer.type === 'touch' ? PIN_SPEED + 18 : PIN_SPEED;
      if (
        !completed &&
        !pinnedNow &&
        now >= pinCooldownUntil &&
        (isNearWall() || isCornered()) &&
        Math.hypot(button.vx, button.vy) < pinSpeedLimit
      ) {
        pinnedUntil = now + pinMsFor();
        pinCooldownUntil = pinnedUntil + 700;
        button.vx = 0;
        button.vy = 0;
      }

      if (isCornered()) {
        if (!corneredSince) corneredSince = now;
        if (!spokeCorner && now - corneredSince > 150) {
          spokeCorner = true;
          callbacks.current.onMascotSpeak('It is stuck in the corner! Please do not click it. Please.');
        }
      } else {
        corneredSince = 0;
      }

      draw();
      frame = requestAnimationFrame(step);
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Arena background
      const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      bg.addColorStop(0, '#f8fafc');
      bg.addColorStop(1, '#eef2ff');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= LOGICAL_W; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, LOGICAL_H);
        ctx.stroke();
      }
      for (let y = 0; y <= LOGICAL_H; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(LOGICAL_W, y + 0.5);
        ctx.stroke();
      }

      // Corner targets
      const cornered = isCornered();
      const corners: [number, number][] = [
        [0, 0],
        [LOGICAL_W, 0],
        [0, LOGICAL_H],
        [LOGICAL_W, LOGICAL_H],
      ];
      corners.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 70, 0, Math.PI * 2);
        ctx.fillStyle = cornered ? 'rgba(5, 150, 105, 0.10)' : 'rgba(79, 70, 229, 0.05)';
        ctx.fill();
      });

      // Field lines from pointer
      if (pointer.active && pointer.x >= 0) {
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 26, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(79, 70, 229, 0.25)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Decoy upgrade button
      ctx.save();
      ctx.shadowColor = 'rgba(5, 150, 105, 0.45)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      const grad = ctx.createLinearGradient(decoy.x, decoy.y, decoy.x, decoy.y + decoy.h);
      grad.addColorStop(0, '#10b981');
      grad.addColorStop(1, '#059669');
      ctx.fillStyle = grad;
      roundRect(ctx, decoy.x, decoy.y, decoy.w, decoy.h, 16);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(5, 150, 105, 0.25)';
      ctx.lineWidth = 6;
      roundRect(ctx, decoy.x - 5, decoy.y - 5, decoy.w + 10, decoy.h + 10, 20);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const displayScale = canvas.getBoundingClientRect().width / LOGICAL_W || 1;
      const textBoost = Math.min(1.55, Math.max(1, 0.82 / displayScale));
      // Keep both lines inside the decoy button even when the mobile font is enlarged.
      const decoyTextWidth = decoy.w - 28;
      ctx.font = `800 ${Math.round(20 * textBoost)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillText('Upgrade to Pro Max', decoy.x + decoy.w / 2, decoy.y + decoy.h / 2 - 9 * textBoost, decoyTextWidth);
      ctx.font = `600 ${Math.round(12 * Math.min(textBoost, 1.3))}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(
        'Only ₹2,499/mo more · Recommended',
        decoy.x + decoy.w / 2,
        decoy.y + decoy.h / 2 + 15 * textBoost,
        decoyTextWidth,
      );

      // Fleeing cancel button
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
      ctx.shadowBlur = cornered ? 4 : 12;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, button.x, button.y, btnW, btnH, 10);
      ctx.fill();
      ctx.restore();
      const pinned = isPinned();
      const pulse = pinned ? (Math.sin(performance.now() / 110) + 1) / 2 : 0;
      if (pinned) {
        const spread = 4 + pulse * 7;
        ctx.strokeStyle = `rgba(5, 150, 105, ${0.25 + pulse * 0.45})`;
        ctx.lineWidth = 3 + pulse * 2;
        roundRect(ctx, button.x - spread, button.y - spread, btnW + spread * 2, btnH + spread * 2, 14);
        ctx.stroke();
      }
      ctx.lineWidth = pinned ? 3 : 2;
      ctx.strokeStyle = pinned || cornered ? '#059669' : '#94a3b8';
      if (!cornered && !pinned) ctx.setLineDash([6, 4]);
      roundRect(ctx, button.x, button.y, btnW, btnH, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pinned || cornered ? '#047857' : '#64748b';
      const label = 'Confirm Cancellation';
      const subLabel = 'Trapped! Click!';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (pinned) {
        ctx.font = `700 ${Math.round(14 * scale * textBoost)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(label, button.x + btnW / 2, button.y + btnH / 2 - 7 * textBoost, btnW - 12);
        ctx.font = `800 ${Math.round(10.5 * Math.min(textBoost, 1.3))}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillStyle = '#059669';
        ctx.fillText(subLabel, button.x + btnW / 2, button.y + btnH / 2 + 10 * textBoost, btnW - 12);
      } else {
        ctx.font = `700 ${Math.round(15 * scale * textBoost)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillText(label, button.x + btnW / 2, button.y + btnH / 2 + 1);
      }

      if (cornered && !pinned) {
        ctx.font = `700 ${Math.round(11 * textBoost)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
        ctx.fillStyle = '#059669';
        const labelY = button.y < LOGICAL_H / 2 ? button.y + btnH + 16 : button.y - 10;
        ctx.fillText('Cornered — click to confirm', button.x + btnW / 2, labelY);
      }
    };

    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
    };
  }, [dailyModifier]);

  const handleUpgrade = () => {
    sound.play('jingle');
    onTrapTriggered('upgrade');
    onMascotSpeak('Pro Max sounds so much better than goodbye.');
  };

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Confirm your cancellation</h1>
      <p className={styles.subcopy}>
        To protect you from accidental cancellations, the confirmation control stays inside our magnetic safety
        field. Reach <strong>Confirm Cancellation</strong> when you can, or treat yourself to Pro Max.
      </p>
      <div className={styles.canvasWrap} style={{ aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}` }}>
        <canvas
          ref={canvasRef}
          style={{ outlineOffset: -3 }}
          className={styles.canvas}
          width={LOGICAL_W}
          height={LOGICAL_H}
          tabIndex={0}
          role="application"
          aria-label="Magnetic cancellation arena. Steer the fleeing Confirm Cancellation button and activate it when it slows down."
        />
      </div>
      <div className={styles.row}>
        <span className={styles.subcopy} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
          <Magnet size={14} aria-hidden="true" />
          Magnetic safety field active
        </span>
        <span className={styles.spacer} />
        <button type="button" className={`${styles.keepButton} ${styles.keepButtonSmall}`} onClick={handleUpgrade}>
          Upgrade to Pro Max
        </button>
      </div>
    </div>
  );
}
