import { brand } from '../assets';
import type { RunTelemetry } from './types';
import { calculateRank, formatMetres, formatRupees, formatTime, getPlanTier } from './telemetry';

export const RECEIPT_WIDTH = 440;
export const RECEIPT_HEIGHT = 796;
export const RECEIPT_DPR = 2;

const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const SANS = "'Plus Jakarta Sans', system-ui, sans-serif";
const INK = '#1f2937';
const FADED = '#6b7280';

let stampImage: HTMLImageElement | null = null;

function loadStamp(): Promise<HTMLImageElement | null> {
  if (stampImage?.complete && stampImage.naturalWidth > 0) return Promise.resolve(stampImage);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      stampImage = img;
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = brand.cancelledStamp;
  });
}

async function ensureFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load(`400 14px ${MONO}`),
      document.fonts.load(`600 14px ${MONO}`),
      document.fonts.load(`700 14px ${MONO}`),
      document.fonts.load(`700 24px ${SANS}`),
      document.fonts.load(`800 48px ${SANS}`),
    ]);
  } catch {
    /* fallback fonts will be used */
  }
}

function serratedPath(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const tooth = 11;
  const depth = 8;
  ctx.beginPath();
  ctx.moveTo(0, depth);
  for (let x = 0; x < width; x += tooth) {
    ctx.lineTo(x + tooth / 2, 0);
    ctx.lineTo(Math.min(x + tooth, width), depth);
  }
  ctx.lineTo(width, height - depth);
  for (let x = width; x > 0; x -= tooth) {
    ctx.lineTo(x - tooth / 2, height);
    ctx.lineTo(Math.max(x - tooth, 0), height - depth);
  }
  ctx.closePath();
}

function dashedLine(ctx: CanvasRenderingContext2D, y: number, x1 = 34, x2 = RECEIPT_WIDTH - 34) {
  ctx.save();
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function dottedRow(ctx: CanvasRenderingContext2D, label: string, value: string, y: number) {
  const left = 36;
  const right = RECEIPT_WIDTH - 36;
  ctx.font = `600 13px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(label, left, y);
  const labelWidth = ctx.measureText(label).width;
  ctx.textAlign = 'right';
  ctx.font = `700 13px ${MONO}`;
  ctx.fillText(value, right, y);
  const valueWidth = ctx.measureText(value).width;
  ctx.font = `400 13px ${MONO}`;
  ctx.fillStyle = '#9ca3af';
  ctx.textAlign = 'left';
  const dotWidth = ctx.measureText('.').width;
  const start = left + labelWidth + 8;
  const end = right - valueWidth - 8;
  let dots = '';
  for (let x = start; x + dotWidth <= end; x += dotWidth) dots += '.';
  ctx.fillText(dots, start, y);
}

function drawBarcode(ctx: CanvasRenderingContext2D, seedText: string, x: number, y: number, width: number, height: number) {
  let seed = 0;
  for (let i = 0; i < seedText.length; i += 1) seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.fillStyle = INK;
  let cursor = x;
  // Guard bars
  const guard = () => {
    ctx.fillRect(cursor, y, 2, height + 6);
    cursor += 4;
    ctx.fillRect(cursor, y, 2, height + 6);
    cursor += 5;
  };
  guard();
  while (cursor < x + width - 14) {
    const barWidth = 1 + Math.floor(next() * 4);
    const gap = 1 + Math.floor(next() * 3);
    ctx.fillRect(cursor, y, barWidth, height);
    cursor += barWidth + gap;
  }
  guard();
}

export function formatReceiptDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

/** Stage number as played, using the run's stage ids so Daily Gauntlet splits name the actual stage. */
export function stageNumberForSplit(telemetry: RunTelemetry, index: number): number {
  return telemetry.stageIds?.[index] ?? index + 1;
}

/** Formats milliseconds as MM:SS.c, with one decimal place. */
export function formatSinkTime(ms: number): string {
  const safe = Math.max(0, ms);
  const tenths = Math.floor((safe % 1000) / 100);
  const totalSeconds = Math.floor(safe / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

/** Returns `Stage XX (MM:SS.c)` for the slowest split, or null when there are no splits. */
export function biggestTimeSink(telemetry: RunTelemetry): string | null {
  const splits = telemetry.stageSplitsMs;
  if (splits.length === 0) return null;
  let index = 0;
  for (let i = 1; i < splits.length; i += 1) {
    if ((splits[i] ?? 0) > (splits[index] ?? 0)) index = i;
  }
  const stage = String(stageNumberForSplit(telemetry, index)).padStart(2, '0');
  return `Stage ${stage} (${formatSinkTime(splits[index] ?? 0)})`;
}

/** Draws the thermal receipt onto a canvas sized at 2× device pixels. */
export async function renderReceipt(
  canvas: HTMLCanvasElement,
  telemetry: RunTelemetry,
  printedAt: Date = new Date(),
): Promise<void> {
  const [stamp] = await Promise.all([loadStamp(), ensureFonts()]);

  canvas.width = RECEIPT_WIDTH * RECEIPT_DPR;
  canvas.height = RECEIPT_HEIGHT * RECEIPT_DPR;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(RECEIPT_DPR, 0, 0, RECEIPT_DPR, 0, 0);
  ctx.clearRect(0, 0, RECEIPT_WIDTH, RECEIPT_HEIGHT);

  // Paper with serrated edges
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.25)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  serratedPath(ctx, RECEIPT_WIDTH, RECEIPT_HEIGHT);
  const paper = ctx.createLinearGradient(0, 0, RECEIPT_WIDTH, 0);
  paper.addColorStop(0, '#f4f1e8');
  paper.addColorStop(0.08, '#fbfaf5');
  paper.addColorStop(0.92, '#fbfaf5');
  paper.addColorStop(1, '#f1eee4');
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.restore();

  // Subtle thermal paper texture lines
  ctx.save();
  serratedPath(ctx, RECEIPT_WIDTH, RECEIPT_HEIGHT);
  ctx.clip();
  ctx.fillStyle = 'rgba(120, 113, 108, 0.025)';
  for (let y = 0; y < RECEIPT_HEIGHT; y += 4) ctx.fillRect(0, y, RECEIPT_WIDTH, 1);
  ctx.restore();

  const cx = RECEIPT_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Cancelled stamp sits underneath the printed text so every telemetry value stays readable.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.translate(cx, 487);
  ctx.rotate((-16 * Math.PI) / 180);
  if (stamp) {
    ctx.drawImage(stamp, -150, -61, 300, 123);
  } else {
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 5;
    ctx.strokeRect(-120, -42, 240, 84);
    ctx.fillStyle = '#E11D48';
    ctx.font = `800 40px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CANCELLED', 0, 2);
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Header
  ctx.fillStyle = INK;
  ctx.font = `800 28px ${SANS}`;
  ctx.fillText('CLOUDSYNERGY PRO', cx, 62);
  ctx.font = `700 13px ${MONO}`;
  ctx.fillStyle = '#374151';
  ctx.fillText('OFFICIAL CANCELLATION RECEIPT', cx, 88);

  const modeLabel = telemetry.mode === 'daily' ? `DAILY ${telemetry.date}` : 'CAMPAIGN';
  ctx.font = `400 12px ${MONO}`;
  ctx.fillStyle = FADED;
  ctx.fillText(`${modeLabel}  ·  ${formatReceiptDate(printedAt)}`, cx, 110);
  ctx.fillText(`RECEIPT #${String(Math.abs(Math.round(telemetry.finalScoreMs * 7 + telemetry.mouseDistancePx)) % 1000000).padStart(6, '0')}`, cx, 128);

  dashedLine(ctx, 146);

  // Final time
  ctx.fillStyle = FADED;
  ctx.font = `600 12px ${MONO}`;
  ctx.fillText('FINAL TIME', cx, 176);
  ctx.fillStyle = INK;
  ctx.font = `800 58px ${SANS}`;
  ctx.fillText(formatTime(telemetry.finalScoreMs), cx, 232);

  const rank = calculateRank(telemetry.finalScoreMs, telemetry.accidentalUpgrades, telemetry.mode);
  const [tier, ...rest] = rank.label.split(' — ');
  const rankTitle = rest.join(' — ');

  // Rank badge
  const badgeW = 300;
  const badgeH = 58;
  const badgeX = cx - badgeW / 2;
  const badgeY = 252;
  ctx.fillStyle = rank.tier === 'C' ? '#fef2f2' : '#eef2ff';
  ctx.strokeStyle = rank.tier === 'C' ? '#E11D48' : '#4F46E5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = rank.tier === 'C' ? '#E11D48' : '#4F46E5';
  ctx.textAlign = 'left';
  ctx.font = `800 30px ${SANS}`;
  ctx.fillText(tier ?? rank.tier, badgeX + 18, badgeY + 40);
  const tierWidth = ctx.measureText(tier ?? rank.tier).width;
  ctx.fillStyle = INK;
  ctx.font = `700 14px ${SANS}`;
  const titleX = badgeX + 18 + tierWidth + 14;
  const maxTitleWidth = badgeX + badgeW - 14 - titleX;
  let titleSize = 14;
  while (ctx.measureText(rankTitle).width > maxTitleWidth && titleSize > 9) {
    titleSize -= 0.5;
    ctx.font = `700 ${titleSize}px ${SANS}`;
  }
  ctx.fillText(rankTitle, titleX, badgeY + 35);

  dashedLine(ctx, 334);

  ctx.textAlign = 'center';
  ctx.fillStyle = FADED;
  ctx.font = `700 12px ${MONO}`;
  ctx.fillText('ITEMISED TELEMETRY', cx, 358);

  const plan = getPlanTier(telemetry.accidentalUpgrades);
  const rows: [string, string][] = [
    ['STAGES SURVIVED', `${telemetry.stageOutcomes.length}/${telemetry.totalStages}`],
    ['ACCIDENTAL UPGRADES', `${telemetry.accidentalUpgrades}x (${formatRupees(plan.price)}/mo)`],
    ['GUILT POPUPS DISMISSED', String(telemetry.guiltPopupsDismissed)],
    ['CURSOR DISTANCE', formatMetres(telemetry.mouseDistanceMetres)],
    ['HINT PENALTIES', `+${(telemetry.hintPenaltyMs / 1000).toFixed(1)}s`],
  ];
  const sink = biggestTimeSink(telemetry);
  if (sink) rows.push(['BIGGEST TIME SINK', sink]);
  rows.forEach(([label, value], index) => dottedRow(ctx, label, value, 390 + index * 28));

  dashedLine(ctx, 562);

  // Splits
  ctx.textAlign = 'center';
  ctx.fillStyle = FADED;
  ctx.font = `700 11px ${MONO}`;
  ctx.fillText('STAGE SPLITS', cx, 584);
  ctx.font = `400 10.5px ${MONO}`;
  ctx.fillStyle = '#4b5563';
  const splits = telemetry.stageSplitsMs;
  const perRow = 4;
  for (let i = 0; i < splits.length; i += 1) {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const colWidth = (RECEIPT_WIDTH - 72) / perRow;
    const x = 36 + col * colWidth + colWidth / 2;
    const y = 604 + row * 17;
    ctx.fillText(`${String(i + 1).padStart(2, '0')} ${formatTime(splits[i] ?? 0)}`, x, y);
  }

  const splitRows = Math.ceil(splits.length / perRow);
  const barcodeY = Math.min(604 + splitRows * 17 + 8, 664);
  drawBarcode(ctx, `${telemetry.finalScoreMs}-${telemetry.date}-${telemetry.mode}-${telemetry.accidentalUpgrades}`, 70, barcodeY, RECEIPT_WIDTH - 140, 34);
  ctx.textAlign = 'center';
  ctx.font = `400 11px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText(
    `0 99900 ${String(Math.round(telemetry.finalScoreMs / 10)).padStart(5, '0')} ${telemetry.accidentalUpgrades}`,
    cx,
    barcodeY + 48,
  );

  ctx.font = `800 18px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.fillText('PLEASE COME BACK :(', cx, RECEIPT_HEIGHT - 52);

  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = FADED;
  ctx.fillText('Built by @shivambehl_', cx, RECEIPT_HEIGHT - 30);

}

export function receiptToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not create receipt image'));
    }, 'image/png');
  });
}

export async function downloadReceipt(canvas: HTMLCanvasElement, telemetry: RunTelemetry): Promise<void> {
  const blob = await receiptToBlob(canvas);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `please-stay-receipt-${telemetry.mode}-${telemetry.date}-${formatTime(telemetry.finalScoreMs).replace(/[:.]/g, '-')}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
