import { VISIBLE_BEATS_AHEAD } from '../domain/chartGenerator';
import type { BioMechanicsState, GameState, HitGrade, PulseClockState } from '../shared/types';

const LANE_KEYS = ['A', 'S', 'D'];
const LANE_COLORS = ['#f45b69', '#38bdf8', '#2dd4bf'];
const JUDGMENT_COLORS: Record<HitGrade, string> = {
  perfect: '#edf1f7',
  good: '#38bdf8',
  shielded: '#2dd4bf',
  miss: '#f45b69',
};

interface DrawLayout {
  width: number;
  height: number;
  padX: number;
  highwayW: number;
  laneW: number;
  hitY: number;
  topY: number;
  travelH: number;
  currentBeat: number;
  pulseKick: number;
}

function drawAtmosphereAndFrame(ctx: CanvasRenderingContext2D, layout: DrawLayout, bio: BioMechanicsState): void {
  ctx.fillStyle = '#10141c';
  ctx.fillRect(0, 0, layout.width, layout.height);

  if (bio.slowMoActive || bio.feverActive) {
    const grad = ctx.createLinearGradient(0, 0, 0, layout.height);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(1, bio.slowMoActive ? 'rgba(56, 189, 248, 0.14)' : 'rgba(245, 158, 11, 0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, layout.width, layout.height);
  }

  ctx.strokeStyle = bio.slowMoActive ? 'rgba(56, 189, 248, 0.4)' : '#252c3a';
  ctx.lineWidth = 1;
  ctx.strokeRect(layout.padX, layout.topY, layout.highwayW, layout.hitY - layout.topY + 26);

  for (let i = 1; i < 3; i += 1) {
    const x = layout.padX + i * layout.laneW;
    ctx.beginPath();
    ctx.moveTo(x, layout.topY);
    ctx.lineTo(x, layout.hitY + 26);
    ctx.strokeStyle = '#1e2532';
    ctx.stroke();
  }
}

function drawBeatBars(ctx: CanvasRenderingContext2D, layout: DrawLayout): void {
  const firstBar = Math.floor(layout.currentBeat);
  for (let b = firstBar; b <= layout.currentBeat + VISIBLE_BEATS_AHEAD; b += 1) {
    const dist = b - layout.currentBeat;
    if (dist < -0.25) continue;
    const y = layout.hitY - (dist / VISIBLE_BEATS_AHEAD) * layout.travelH;
    if (y < layout.topY || y > layout.hitY + 20) continue;
    const isMeasure = b % 4 === 0;
    ctx.beginPath();
    ctx.moveTo(layout.padX, y);
    ctx.lineTo(layout.padX + layout.highwayW, y);
    ctx.strokeStyle = isMeasure
      ? `rgba(244, 91, 105, ${0.28 + layout.pulseKick * 0.2})`
      : 'rgba(142, 154, 176, 0.14)';
    ctx.lineWidth = isMeasure ? 2 : 1;
    ctx.stroke();
  }
}

function drawHitLineAndPads(ctx: CanvasRenderingContext2D, layout: DrawLayout, bio: BioMechanicsState): void {
  ctx.beginPath();
  ctx.moveTo(layout.padX - 6, layout.hitY);
  ctx.lineTo(layout.padX + layout.highwayW + 6, layout.hitY);
  ctx.strokeStyle = bio.shieldFlashMs > 0 ? '#2dd4bf' : bio.slowMoActive ? '#38bdf8' : '#f45b69';
  ctx.lineWidth = 2.5 + layout.pulseKick * 2.5;
  ctx.stroke();

  for (let lane = 0; lane < 3; lane += 1) {
    const cx = layout.padX + lane * layout.laneW + layout.laneW / 2;
    ctx.beginPath();
    ctx.arc(cx, layout.hitY, 19 + layout.pulseKick * 4, 0, Math.PI * 2);
    ctx.fillStyle = bio.shieldFlashMs > 0 ? 'rgba(45, 212, 191, 0.22)' : 'rgba(22, 27, 36, 0.9)';
    ctx.fill();
    ctx.strokeStyle = LANE_COLORS[lane];
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#10141c';
    ctx.beginPath();
    ctx.roundRect(cx - 12, layout.hitY + 34, 24, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#edf1f7';
    ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(LANE_KEYS[lane], cx, layout.hitY + 44);
  }
}

function drawNotes(ctx: CanvasRenderingContext2D, layout: DrawLayout, game: GameState, bio: BioMechanicsState): void {
  for (const note of game.notes) {
    if (note.resolved) continue;
    const dist = note.targetBeat - layout.currentBeat;
    if (dist > VISIBLE_BEATS_AHEAD || dist < -0.18) continue;
    const y = layout.hitY - (dist / VISIBLE_BEATS_AHEAD) * layout.travelH;
    const cx = layout.padX + note.lane * layout.laneW + layout.laneW / 2;
    ctx.beginPath();
    ctx.roundRect(cx - layout.laneW * 0.32, y - 10, layout.laneW * 0.64, 20, 6);
    ctx.fillStyle = bio.feverActive ? '#f59e0b' : bio.slowMoActive ? '#38bdf8' : LANE_COLORS[note.lane];
    ctx.fill();
    ctx.strokeStyle = '#edf1f7';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
}

function drawHudAndJudgment(
  ctx: CanvasRenderingContext2D,
  layout: DrawLayout,
  game: GameState,
  bio: BioMechanicsState,
  active: boolean,
): void {
  if (active) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8e9ab0';
    ctx.font = '500 12px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('Score', layout.padX, 24);
    ctx.fillStyle = '#edf1f7';
    ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(String(game.score), layout.padX + 46, 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#8e9ab0';
    ctx.font = '500 12px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(`Combo ${game.combo}  ${game.multiplier.toFixed(1)}x`, layout.padX + layout.highwayW, 24);

    const progress = Math.min(1, game.elapsedMs / game.durationMs);
    ctx.fillStyle = '#1e2532';
    ctx.fillRect(layout.padX, layout.height - 22, layout.highwayW, 4);
    ctx.fillStyle = bio.slowMoActive ? '#38bdf8' : '#f45b69';
    ctx.fillRect(layout.padX, layout.height - 22, layout.highwayW * progress, 4);
  }

  if (game.lastJudgment && game.elapsedMs - game.lastJudgment.atMs < 650) {
    const age = (game.elapsedMs - game.lastJudgment.atMs) / 650;
    ctx.save();
    ctx.globalAlpha = 1 - age;
    ctx.textAlign = 'center';
    ctx.font = '700 26px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = JUDGMENT_COLORS[game.lastJudgment.grade];
    ctx.fillText(game.lastJudgment.label, layout.width / 2, layout.hitY - 96 - age * 14);
    ctx.restore();
  }
}

export function renderBeatFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clock: PulseClockState,
  bio: BioMechanicsState,
  game: GameState,
  active: boolean,
  reducedMotion: boolean,
): void {
  const padX = Math.max(36, width * 0.13);
  const highwayW = width - padX * 2;
  const hitY = height - 88;
  const topY = 48;
  const layout: DrawLayout = {
    width,
    height,
    padX,
    highwayW,
    laneW: highwayW / 3,
    hitY,
    topY,
    travelH: hitY - topY,
    currentBeat: clock.beatCount + clock.beatPhase,
    pulseKick: reducedMotion ? 0 : Math.pow(1 - clock.beatPhase, 3),
  };

  drawAtmosphereAndFrame(ctx, layout, bio);
  drawBeatBars(ctx, layout);
  drawHitLineAndPads(ctx, layout, bio);
  drawNotes(ctx, layout, game, bio);
  drawHudAndJudgment(ctx, layout, game, bio, active);
}
