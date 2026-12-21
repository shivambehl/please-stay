import { useEffect, useRef } from 'react';
import { Orbit } from 'lucide-react';
import { stageArt } from '../assets';
import type { StageProps } from '../engine/types';
import { sound } from '../engine/sound';
import styles from './stages.module.css';

const W = 640;
const H = 360;

interface Well {
  label: string;
  color: string;
  radius: number;
  orbitRadius: number;
  speed: number;
  phase: number;
  cx: number;
  cy: number;
  x: number;
  y: number;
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

export default function Stage09UpsellGravity({ dailyModifier, onComplete, onTrapTriggered, onMascotSpeak }: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef({ onComplete, onTrapTriggered, onMascotSpeak });
  callbacks.current = { onComplete, onTrapTriggered, onMascotSpeak };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gravityMultiplier = dailyModifier === 'double_drift' ? 1.8 : 1;
    const tokenScale = dailyModifier === 'tiny_targets' ? 0.85 : 1;
    const tokenW = 176 * tokenScale;
    const tokenH = 46 * tokenScale;
    const home = { x: W / 2, y: 44 };

    const token = { x: home.x, y: home.y, vx: 0, vy: 0 };
    let dragging = false;
    let dragOffset = { x: 0, y: 0 };
    const dragTarget = { x: home.x, y: home.y };
    let completed = false;
    let returning = false;
    let shredding = 0;
    let frame = 0;
    let last = performance.now();
    let time = 0;
    let dpr = 1;
    let lastTrap = 0;

    const shredderImg = new Image();
    shredderImg.src = stageArt.shredder;
    const shredderRect = { x: W / 2 - 120, y: H - 122, w: 240, h: 120 };
    const slot = { x: W / 2 - 62, y: H - 104, w: 124, h: 22 };

    const wells: Well[] = [
      { label: 'Annual Plan -40%', color: '#059669', radius: 28, orbitRadius: 105, speed: 0.55, phase: 0, cx: 165, cy: 160, x: 0, y: 0 },
      { label: 'AI Add-on', color: '#4F46E5', radius: 26, orbitRadius: 55, speed: -0.8, phase: 2.1, cx: 330, cy: 155, x: 0, y: 0 },
      { label: 'Free Mug', color: '#D97706', radius: 25, orbitRadius: 95, speed: 0.65, phase: 4.2, cx: 480, cy: 160, x: 0, y: 0 },
    ];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    };
    resize();

    const toLogical = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * W,
        y: ((event.clientY - rect.top) / rect.height) * H,
      };
    };

    const tokenHit = (x: number, y: number) =>
      Math.abs(x - token.x) <= tokenW / 2 + 14 && Math.abs(y - token.y) <= tokenH / 2 + 14;

    const onDown = (event: PointerEvent) => {
      if (completed || returning) return;
      const p = toLogical(event);
      if (tokenHit(p.x, p.y)) {
        event.preventDefault();
        dragging = true;
        dragOffset = { x: token.x - p.x, y: token.y - p.y };
        dragTarget.x = token.x;
        dragTarget.y = token.y;
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch {
          /* ignore */
        }
        sound.play('click');
      }
    };

    const onMove = (event: PointerEvent) => {
      if (!dragging) return;
      event.preventDefault();
      const p = toLogical(event);
      dragTarget.x = p.x + dragOffset.x;
      dragTarget.y = p.y + dragOffset.y;
    };

    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      if (!completed && token.y < slot.y - 10) {
        returning = true;
      }
    };

    // Keyboard support: arrow keys move the token, which is "held" while keys are used.
    let keyboardHeld = false;
    const onKey = (event: KeyboardEvent) => {
      if (completed || returning) return;
      const step = event.shiftKey ? 24 : 12;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const move = moves[event.key];
      if (!move) return;
      event.preventDefault();
      if (!keyboardHeld) {
        keyboardHeld = true;
        dragging = true;
        dragTarget.x = token.x;
        dragTarget.y = token.y;
      }
      dragTarget.x = Math.max(0, Math.min(W, dragTarget.x + move[0]));
      dragTarget.y = Math.max(0, Math.min(H, dragTarget.y + move[1]));
    };
    const onBlur = () => {
      if (keyboardHeld) {
        keyboardHeld = false;
        onUp();
      }
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('keydown', onKey);
    canvas.addEventListener('blur', onBlur);

    const respawn = () => {
      returning = true;
      dragging = false;
      keyboardHeld = false;
    };

    const updateWells = () => {
      wells.forEach((well) => {
        well.x = well.cx + Math.cos(time * well.speed + well.phase) * well.orbitRadius;
        well.y = well.cy + Math.sin(time * well.speed + well.phase) * well.orbitRadius * 0.35;
      });
    };

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      time += dt;
      updateWells();

      if (!completed) {
        if (dragging) {
          // The token follows the pointer with a soft spring, while gravity wells pull it.
          const follow = 1 - Math.pow(0.0005, dt);
          token.vx += (dragTarget.x - token.x) * follow * 18 * dt * 10;
          token.vy += (dragTarget.y - token.y) * follow * 18 * dt * 10;

          wells.forEach((well) => {
            const dx = well.x - token.x;
            const dy = well.y - token.y;
            const dist = Math.max(Math.hypot(dx, dy), 20);
            const reach = 170;
            if (dist < reach) {
              const pull = (1 - dist / reach) * 2600 * gravityMultiplier;
              token.vx += (dx / dist) * pull * dt;
              token.vy += (dy / dist) * pull * dt;
            }
            if (dist < well.radius + Math.min(tokenW, tokenH) * 0.35) {
              const t = performance.now();
              if (t - lastTrap > 600) {
                lastTrap = t;
                sound.play('jingle');
                callbacks.current.onTrapTriggered('upgrade');
                callbacks.current.onMascotSpeak(`Ooh, “${well.label}” caught your token! It has been added to your plan.`);
              }
              respawn();
            }
          });

          const damp = Math.pow(0.0008, dt);
          token.vx *= damp;
          token.vy *= damp;
          token.x += token.vx * dt;
          token.y += token.vy * dt;
        } else if (returning) {
          token.x += (home.x - token.x) * Math.min(1, dt * 6);
          token.y += (home.y - token.y) * Math.min(1, dt * 6);
          token.vx = 0;
          token.vy = 0;
          if (Math.hypot(home.x - token.x, home.y - token.y) < 2) {
            token.x = home.x;
            token.y = home.y;
            returning = false;
          }
        }

        token.x = Math.max(tokenW / 2, Math.min(W - tokenW / 2, token.x));
        token.y = Math.max(tokenH / 2, Math.min(H - tokenH / 2, token.y));

        const inSlot =
          token.x > slot.x - 10 && token.x < slot.x + slot.w + 10 && token.y > slot.y - 14 && token.y < H;
        if (inSlot && !returning) {
          completed = true;
          dragging = false;
          shredding = now;
          sound.play('shred');
          callbacks.current.onMascotSpeak('No! Not the shredder! That token was non-refundable!');
          window.setTimeout(() => callbacks.current.onComplete({}), 900);
        }
      }

      draw(now);
      frame = requestAnimationFrame(step);
    };

    const draw = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const displayScale = canvas.getBoundingClientRect().width / W || 1;
      const boost = Math.min(1.5, Math.max(1, 0.8 / displayScale));

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#f8fafc');
      bg.addColorStop(1, '#eef2ff');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Orbit paths
      wells.forEach((well) => {
        ctx.beginPath();
        ctx.ellipse(well.cx, well.cy, well.orbitRadius, well.orbitRadius * 0.35, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.setLineDash([3, 6]);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // Start zone
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(79, 70, 229, 0.35)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, home.x - tokenW / 2 - 8, home.y - tokenH / 2 - 8, tokenW + 16, tokenH + 16, 12);
      ctx.stroke();
      ctx.setLineDash([]);

      // Gravity wells
      wells.forEach((well) => {
        const glow = ctx.createRadialGradient(well.x, well.y, well.radius * 0.4, well.x, well.y, well.radius * 2.6);
        glow.addColorStop(0, `${well.color}55`);
        glow.addColorStop(1, `${well.color}00`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(well.x, well.y, well.radius * 2.6, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 3; i += 1) {
          const r = well.radius + 8 + ((time * 30 + i * 18) % 54);
          ctx.beginPath();
          ctx.arc(well.x, well.y, r, 0, Math.PI * 2);
          ctx.strokeStyle = `${well.color}${Math.round(Math.max(0, 1 - (r - well.radius) / 62) * 90).toString(16).padStart(2, '0')}`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
        ctx.fillStyle = well.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

      });

      // Offer labels sit in fixed, evenly spaced lanes so orbiting wells never make them overlap.
      const labelAnchors = [112, 320, 528];
      const labelY = 104;
      ctx.font = `800 ${Math.round(11 * boost)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      wells.forEach((well, index) => {
        const lx = labelAnchors[index] ?? well.x;
        const labelWidth = ctx.measureText(well.label).width + 16;
        const labelHeight = Math.round(20 * Math.min(boost, 1.25));

        ctx.beginPath();
        ctx.moveTo(lx, labelY + labelHeight / 2);
        ctx.lineTo(well.x, well.y - well.radius - 4);
        ctx.strokeStyle = `${well.color}66`;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        roundRect(ctx, lx - labelWidth / 2, labelY - labelHeight / 2, labelWidth, labelHeight, labelHeight / 2);
        ctx.fill();
        ctx.strokeStyle = well.color;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.fillStyle = well.color;
        ctx.fillText(well.label, lx, labelY + 0.5);
      });

      // Shredder
      if (shredderImg.complete && shredderImg.naturalWidth > 0) {
        const drawH = shredderRect.w / 2;
        ctx.drawImage(shredderImg, shredderRect.x, shredderRect.y, shredderRect.w, drawH);
      }
      ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
      roundRect(ctx, slot.x, slot.y, slot.w, 8, 4);
      ctx.fill();
      ctx.font = `700 ${Math.round(11 * boost)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText('SHREDDER', W / 2, H - 30);

      // Token
      let tx = token.x;
      let ty = token.y;
      let alpha = 1;
      let squash = 1;
      if (completed) {
        const t = Math.min(1, (now - shredding) / 850);
        ty = token.y + t * 60;
        alpha = 1 - t;
        squash = 1 - t * 0.8;
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(tx, ty);
      ctx.scale(1, squash);
      ctx.shadowColor = 'rgba(79, 70, 229, 0.35)';
      ctx.shadowBlur = dragging ? 20 : 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, -tokenW / 2, -tokenH / 2, tokenW, tokenH, 10);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#4F46E5';
      ctx.setLineDash([5, 3]);
      roundRect(ctx, -tokenW / 2 + 4, -tokenH / 2 + 4, tokenW - 8, tokenH - 8, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#4F46E5';
      ctx.font = `800 ${Math.round(14 * tokenScale * boost)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Cancellation Token', 0, 1);
      ctx.restore();

    };

    updateWells();
    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('keydown', onKey);
      canvas.removeEventListener('blur', onBlur);
    };
  }, [dailyModifier]);

  return (
    <div className={styles.stage}>
      <h1 className={styles.heading}>Shred your cancellation token</h1>
      <p className={styles.subcopy}>
        Drag the <strong>Cancellation Token</strong> into the shredder to finalise. Please ignore the irresistible offers
        floating around. Or don&apos;t.
      </p>
      <div className={styles.canvasWrap} style={{ aspectRatio: `${W} / ${H}` }}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          width={W}
          height={H}
          tabIndex={0}
          role="application"
          aria-label="Drag the cancellation token into the shredder at the bottom. Arrow keys also move the token."
          style={{ cursor: 'grab', outlineOffset: -3 }}
        />
      </div>
      <div className={styles.row}>
        <span className={styles.subcopy} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
          <Orbit size={14} aria-hidden="true" />
          3 limited-time offers orbiting nearby
        </span>
        <span className={styles.spacer} />
        <button
          type="button"
          className={`${styles.keepButton} ${styles.keepButtonSmall}`}
          onClick={() => {
            sound.play('jingle');
            onTrapTriggered('upgrade');
            onMascotSpeak('Annual plan locked in. Forty percent off, forever and ever!');
          }}
        >
          Claim Annual Plan -40%
        </button>
      </div>
    </div>
  );
}
