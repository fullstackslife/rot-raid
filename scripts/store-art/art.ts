/**
 * Local store-art board. Draws the key image, the Poki square thumbnail and the app icon
 * with the same Canvas functions the game uses. It is a dev-only page: Vite serves it at
 * /scripts/store-art/art.html?art=key|poki|icon and the production build does not include it.
 * Playwright opens it, reads canvas.toDataURL('image/png') and writes the file into store/.
 */
import { COLORS, FONT_DISPLAY } from '../../src/game/config';
import { ACTIVE_LEVEL } from '../../src/game/levels';
import {
  drawChompGate,
  drawGeyser,
  drawNib,
  drawWhirlvine,
  drawWobblet,
} from '../../src/game/render';
import { chompGatePose, geyserPose, whirlvinePose } from '../../src/game/traps';
import type {
  ChompGateTrap,
  GeyserTrap,
  PlayerState,
  WhirlvineTrap,
} from '../../src/game/types';

const canvas = document.querySelector<HTMLCanvasElement>('#art')!;
const ctx = canvas.getContext('2d')!;

const WHIRL = ACTIVE_LEVEL.traps.find((t): t is WhirlvineTrap => t.type === 'whirlvine')!;
const GEYSER = ACTIVE_LEVEL.traps.find((t): t is GeyserTrap => t.type === 'geyser')!;
const GATE = ACTIVE_LEVEL.traps.find((t): t is ChompGateTrap => t.type === 'chompGate')!;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const value = Number.parseInt(clean, 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function glow(x: number, y: number, radius: number, color: string, alpha: number): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, hexToRgba(color, alpha));
  gradient.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function sparkle(x: number, y: number, size: number, color: string, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x + size * 0.2, y - size * 0.2, x + size, y);
  ctx.quadraticCurveTo(x + size * 0.2, y + size * 0.2, x, y + size);
  ctx.quadraticCurveTo(x - size * 0.2, y + size * 0.2, x - size, y);
  ctx.quadraticCurveTo(x - size * 0.2, y - size * 0.2, x, y - size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function dotGrid(w: number, h: number, step: number, radius: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, .07)';
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function background(w: number, h: number): void {
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, w * 0.05, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, '#33216b');
  bg.addColorStop(0.55, '#1a1040');
  bg.addColorStop(1, '#090416');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  dotGrid(w, h, 28, 1.4);
}

/** A tilted checkerboard vault floor, drawn in the same colors as the game floor. */
function checkerPanel(
  x: number,
  y: number,
  w: number,
  h: number,
  tile: number,
  rotate: number,
): void {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rotate);
  ctx.translate(-w / 2, -h / 2);

  const r = 34;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, r);
  ctx.fillStyle = COLORS.floorB;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let row = 0; row * tile < h; row += 1) {
    for (let col = 0; col * tile < w; col += 1) {
      if ((row + col) % 2 === 0) {
        ctx.fillStyle = COLORS.floorA;
        ctx.fillRect(col * tile, row * tile, tile, tile);
      }
    }
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, .04)';
  ctx.lineWidth = 2;
  for (let col = 0; col <= w / tile; col += 1) {
    ctx.beginPath();
    ctx.moveTo(col * tile, 0);
    ctx.lineTo(col * tile, h);
    ctx.stroke();
  }
  for (let row = 0; row <= h / tile; row += 1) {
    ctx.beginPath();
    ctx.moveTo(0, row * tile);
    ctx.lineTo(w, row * tile);
    ctx.stroke();
  }
  ctx.restore();

  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(12, 6, 30, .85)';
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(141, 115, 204, .55)';
  ctx.stroke();
  ctx.restore();
}

/** A soft dark edge so the art reads well on bright portal pages. */
function vignette(w: number, h: number, strength: number): void {
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
  v.addColorStop(0, 'rgba(0, 0, 0, 0)');
  v.addColorStop(1, `rgba(5, 2, 14, ${strength})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function player(
  x: number,
  y: number,
  facingX: number,
  facingY: number,
  scale: number,
  moving: boolean,
  hasLoot: boolean,
): void {
  const state: PlayerState = {
    x: 0,
    y: 0,
    vx: moving ? facingX * 200 : 0,
    vy: moving ? facingY * 200 : 0,
    r: 18,
    facing: { x: facingX, y: facingY },
    hearts: 3,
    invuln: 0,
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawNib(ctx, state, 0.42, moving, hasLoot);
  ctx.restore();
}

function whirlAt(x: number, y: number, reach: number, scale: number, time: number): void {
  const trap: WhirlvineTrap = { ...WHIRL, x: 0, y: 0, reach };
  const pose = whirlvinePose({ ...WHIRL, reach }, time);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawWhirlvine(ctx, trap, pose, time);
  ctx.restore();
}

function geyserAt(x: number, y: number, radius: number, scale: number, time: number): void {
  const source: GeyserTrap = { ...GEYSER, radius };
  const trap: GeyserTrap = { ...source, x: 0, y: 0 };
  const pose = geyserPose(source, time);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawGeyser(ctx, trap, pose, time);
  ctx.restore();
}

function gateAt(
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
  time: number,
): void {
  const source: ChompGateTrap = { ...GATE, w, h };
  const trap: ChompGateTrap = { ...source, x: 0, y: 0 };
  const pose = chompGatePose(source, time);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawChompGate(ctx, trap, pose, time);
  ctx.restore();
}

// Trap times that land in the most readable pose:
// Whirlvine spinning with the arm sweeping right, Geyser mid warning, Chomp Gate mid warning.
const T_WHIRL = WHIRL.rest + WHIRL.windup + WHIRL.spin * 0.5;
const T_GEYSER = 1.3;
const T_GATE = 2.7;
// Closed pose: full-length jaws with teeth, the clearest read for art.
const T_GATE_CLOSED = 0;

function speedStreaks(points: Array<[number, number, number, number, number]>, color: string): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [x, y, len, width, alpha] of points) {
    ctx.strokeStyle = hexToRgba(color, alpha);
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len, y + len * 0.16);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1920x1080 key image
// ---------------------------------------------------------------------------

function drawKeyArt(): void {
  const W = 1920;
  const H = 1080;
  canvas.width = W;
  canvas.height = H;

  // Everything is drawn in a 1280x720 design space and scaled up, so the Canvas art is crisp.
  ctx.save();
  ctx.scale(W / 1280, H / 720);

  background(1280, 720);
  glow(640, 640, 520, COLORS.lime, 0.16);
  glow(180, 200, 420, COLORS.pink, 0.16);
  glow(1110, 250, 420, COLORS.teal, 0.13);

  checkerPanel(56, 300, 1168, 386, 58, -0.03);

  // Traps behind Nib.
  whirlAt(255, 470, 150, 1.05, T_WHIRL);
  geyserAt(905, 560, 84, 1.0, T_GEYSER);
  glow(1180, 560, 170, COLORS.lime, 0.24);
  gateAt(1080, 336, 48, 252, 1.0, T_GATE_CLOSED);

  // Nib sprinting out with Wobblet on the head.
  speedStreaks(
    [
      [388, 596, 74, 12, 0.42],
      [372, 628, 96, 8, 0.3],
      [392, 660, 60, 6, 0.22],
      [1012, 520, 70, 9, 0.26],
    ],
    COLORS.teal,
  );
  player(585, 548, 0.95, 0.3, 3.5, true, true);

  // Loot sparkles around the carried Wobblet and along the run line.
  const sparkles: Array<[number, number, number, string, number]> = [
    [590, 398, 16, COLORS.yellow, 0.95],
    [512, 448, 11, COLORS.cream, 0.9],
    [668, 452, 12, COLORS.pink, 0.9],
    [746, 430, 9, COLORS.lime, 0.85],
    [820, 588, 11, COLORS.yellow, 0.75],
    [360, 560, 10, COLORS.cream, 0.7],
    [170, 590, 12, COLORS.pink, 0.55],
    [1200, 610, 9, COLORS.lime, 0.65],
  ];
  for (const [x, y, size, color, alpha] of sparkles) {
    sparkle(x, y, size, color, alpha);
  }

  // Logo: ROT in cream, RAID in lime, with a dark outline and drop shadow.
  ctx.save();
  ctx.translate(640, 150);
  ctx.rotate(-0.024);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const fontSize = 168;
  ctx.font = `900 ${fontSize}px ${FONT_DISPLAY}`;
  const rotWidth = ctx.measureText('ROT ').width;
  const raidWidth = ctx.measureText('RAID').width;
  const total = rotWidth + raidWidth;
  const left = -total / 2;

  const drawWord = (word: string, x: number, fill: string | CanvasGradient): void => {
    ctx.textAlign = 'left';
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#12092c';
    ctx.strokeText(word, x, 10);
    ctx.fillStyle = '#12092c';
    ctx.fillText(word, x + 5, 16);
    ctx.fillStyle = fill;
    ctx.fillText(word, x, 0);
  };

  const limeGradient = ctx.createLinearGradient(0, -80, 0, 86);
  limeGradient.addColorStop(0, '#e6ffad');
  limeGradient.addColorStop(0.5, '#b8ff4f');
  limeGradient.addColorStop(1, '#6cc72b');

  drawWord('ROT', left, COLORS.cream);
  drawWord('RAID', left + rotWidth, limeGradient);
  ctx.restore();

  vignette(1280, 720, 0.5);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 628x628 Poki square thumbnail (no text)
// ---------------------------------------------------------------------------

function drawPokiSquare(): void {
  const S = 628;
  canvas.width = S;
  canvas.height = S;

  background(S, S);
  glow(300, 420, 420, COLORS.lime, 0.24);
  glow(70, 90, 300, COLORS.pink, 0.2);
  glow(600, 110, 280, COLORS.teal, 0.16);

  checkerPanel(-30, 250, 700, 430, 58, -0.045);

  // Trap on the left sweeps toward Nib, gate jaws guard the right.
  whirlAt(64, 296, 138, 1.12, T_WHIRL);
  gateAt(540, 214, 42, 244, 1.0, T_GATE_CLOSED);

  // Geyser bubbles behind Nib's feet.
  geyserAt(462, 548, 78, 0.82, T_GEYSER);

  speedStreaks(
    [
      [176, 470, 62, 11, 0.45],
      [164, 500, 82, 8, 0.32],
      [178, 530, 54, 6, 0.24],
    ],
    COLORS.teal,
  );

  // Nib, large and centred, running right with Wobblet on the head.
  player(322, 432, 0.92, 0.38, 4.5, true, true);

  const sparkles: Array<[number, number, number, string, number]> = [
    [330, 268, 17, COLORS.yellow, 0.95],
    [236, 330, 12, COLORS.cream, 0.9],
    [420, 340, 12, COLORS.pink, 0.9],
    [474, 280, 10, COLORS.lime, 0.85],
    [112, 516, 12, COLORS.yellow, 0.8],
    [556, 556, 10, COLORS.lime, 0.8],
    [74, 556, 9, COLORS.cream, 0.7],
  ];
  for (const [x, y, size, color, alpha] of sparkles) {
    sparkle(x, y, size, color, alpha);
  }

  vignette(S, S, 0.42);
}

// ---------------------------------------------------------------------------
// 512x512 app icon
// ---------------------------------------------------------------------------

function drawIcon(): void {
  const S = 512;
  canvas.width = S;
  canvas.height = S;

  background(S, S);
  glow(256, 270, 280, COLORS.lime, 0.35);
  glow(100, 80, 200, COLORS.pink, 0.22);
  glow(430, 440, 220, COLORS.teal, 0.18);

  // Lime ring behind Wobblet.
  ctx.save();
  ctx.strokeStyle = hexToRgba(COLORS.lime, 0.5);
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(256, 268, 190, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, .12)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(256, 268, 212, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Big Wobblet face.
  drawWobblet(ctx, 256, 268, 4.35, 0.65, { lookX: 2.5, lookY: 1.5, shadow: true });

  const sparkles: Array<[number, number, number, string, number]> = [
    [96, 116, 18, COLORS.yellow, 0.95],
    [420, 108, 14, COLORS.cream, 0.9],
    [440, 386, 15, COLORS.pink, 0.9],
    [76, 404, 13, COLORS.lime, 0.85],
  ];
  for (const [x, y, size, color, alpha] of sparkles) {
    sparkle(x, y, size, color, alpha);
  }

  vignette(S, S, 0.46);
}

const which = new URLSearchParams(location.search).get('art') ?? 'key';
if (which === 'key') {
  drawKeyArt();
} else if (which === 'poki') {
  drawPokiSquare();
} else if (which === 'icon') {
  drawIcon();
} else {
  throw new Error(`Unknown art board: ${which}`);
}

// Signal to the capture script that the canvas is painted.
(window as unknown as { __artReady?: boolean }).__artReady = true;
