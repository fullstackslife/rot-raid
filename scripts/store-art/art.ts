/**
 * Local store-art board. Draws the key image, the Poki square thumbnail, the animated Poki
 * thumbnail frames and the app icon with the same Canvas functions the game uses. It is a
 * dev-only page: Vite serves it at /scripts/store-art/art.html?art=key|poki|icon|anim and the
 * production build does not include it. Playwright opens it, reads the canvas and writes the
 * file into store/.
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
import { chompGatePose, geyserPose, whirlvinePose, type GeyserPose } from '../../src/game/traps';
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

// ---------------------------------------------------------------------------
// 1080x1080 animated Poki thumbnail: seamless 2.4 s loop, no words
// Nib runs in, grabs Wobblet (burst), the Gloop Geyser warns and fires, Nib runs
// out, Wobblet pops back in. Frame 0 and frame 2.4 s are identical.
// ---------------------------------------------------------------------------

const ANIM_LOOP = 2.4;
const ANIM_FPS = 50;
const ANIM_NIB_SCALE = 3.2;
const ANIM_NIB_SPEED = 500;
const ANIM_NIB_START_X = -100;
const ANIM_NIB_Y = 415;
const ANIM_GRAB_T = 0.72;
const ANIM_ATTACH_T = 0.88;
const ANIM_EXIT_T = 1.7;
const ANIM_RESPAWN_T = 1.74;
const ANIM_WOBBLET_X = 300;
const ANIM_WOBBLET_Y = 385;
const ANIM_WOBBLET_SCALE = 2;
const ANIM_CARRY_SCALE = ANIM_NIB_SCALE * 0.62;
const ANIM_GX = 352;
const ANIM_GY = 548;
const ANIM_G_DRAW_SCALE = 1.05;
const ANIM_WARN_START = 0.55;
const ANIM_BLAST_START = 0.97;
const ANIM_BLAST_END = 1.47;

function animUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutBack(u: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

function drawAnimFrame(tRaw: number): void {
  const S = 1080;
  canvas.width = S;
  canvas.height = S;
  const t = ((tRaw % ANIM_LOOP) + ANIM_LOOP) % ANIM_LOOP;
  const K = S / 628;

  ctx.save();
  ctx.scale(K, K);

  background(628, 628);
  glow(300, 420, 420, COLORS.lime, 0.24);
  glow(70, 90, 300, COLORS.pink, 0.2);
  glow(600, 110, 280, COLORS.teal, 0.16);
  checkerPanel(-30, 250, 700, 430, 58, -0.045);

  whirlAt(64, 296, 138, 1.12, T_WHIRL);
  // Time 1.7 lands the Chomp Gate in its open pose, so Nib escapes through it.
  gateAt(540, 214, 42, 244, 1.0, 1.7);

  // Gloop Geyser: idle, warn with bubbles and ring, then the blast.
  const gTime = t * ((Math.PI * 2 * 2) / ANIM_LOOP);
  let gPose: GeyserPose;
  if (t < ANIM_WARN_START) {
    gPose = { type: 'geyser', phase: 'idle', progress: t / ANIM_WARN_START };
  } else if (t < ANIM_BLAST_START) {
    gPose = {
      type: 'geyser',
      phase: 'warn',
      progress: (t - ANIM_WARN_START) / (ANIM_BLAST_START - ANIM_WARN_START),
    };
  } else if (t < ANIM_BLAST_END) {
    gPose = {
      type: 'geyser',
      phase: 'blast',
      progress: (t - ANIM_BLAST_START) / (ANIM_BLAST_END - ANIM_BLAST_START),
    };
  } else {
    gPose = { type: 'geyser', phase: 'idle', progress: (t - ANIM_BLAST_END) / (ANIM_LOOP - ANIM_BLAST_END) };
  }
  ctx.save();
  ctx.translate(ANIM_GX, ANIM_GY);
  ctx.scale(ANIM_G_DRAW_SCALE, ANIM_G_DRAW_SCALE);
  drawGeyser(ctx, { ...GEYSER, x: 0, y: 0, radius: 84 }, gPose, gTime);
  ctx.restore();

  const nibX = ANIM_NIB_START_X + ANIM_NIB_SPEED * t;
  const nibTime = t + 0.5;
  const bob = Math.sin(nibTime * 18) * 2.2;
  const headX = nibX;
  const headY = ANIM_NIB_Y + (bob - 46) * ANIM_NIB_SCALE;
  const onScreen = nibX - 122 < 628 && nibX + 80 > 0;
  const attached = t >= ANIM_ATTACH_T && t < ANIM_EXIT_T;

  // Speed streaks behind Nib while he runs.
  if (nibX > -60 && nibX < 740) {
    speedStreaks(
      [
        [nibX - 84, 398 - bob * 3, 52, 9, 0.34],
        [nibX - 96, 420 - bob * 3, 68, 7, 0.26],
        [nibX - 80, 442 - bob * 3, 42, 5, 0.18],
      ],
      COLORS.teal,
    );
  }

  // Wobblet waiting in the nook spot before the grab.
  if (t < ANIM_GRAB_T) {
    const wobbleBob = Math.sin((t / ANIM_LOOP) * Math.PI * 4) * 4;
    drawWobblet(ctx, ANIM_WOBBLET_X, ANIM_WOBBLET_Y + wobbleBob, ANIM_WOBBLET_SCALE, 0.35, {
      lookX: -3.5,
      lookY: 0.6,
      shadow: true,
    });
  }

  // Wobblet pops back in after Nib has left, so the loop can start again cleanly.
  if (t >= ANIM_RESPAWN_T) {
    const u = animUnit((t - ANIM_RESPAWN_T) / 0.22);
    const scale = ANIM_WOBBLET_SCALE * Math.max(0.001, easeOutBack(u));
    const wobbleBob = Math.sin((t / ANIM_LOOP) * Math.PI * 4) * 4;
    drawWobblet(ctx, ANIM_WOBBLET_X, ANIM_WOBBLET_Y + wobbleBob, scale, 0.35, {
      lookX: -3.5,
      lookY: 0.6,
      shadow: u > 0.4,
    });
    if (u < 1) {
      ctx.save();
      ctx.globalAlpha = (1 - u) * 0.9;
      ctx.strokeStyle = COLORS.lime;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(ANIM_WOBBLET_X, ANIM_WOBBLET_Y - 6, 20 + u * 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (t < ANIM_RESPAWN_T + 0.42) {
      const v = (t - ANIM_RESPAWN_T) / 0.42;
      const cols = [COLORS.yellow, COLORS.cream, COLORS.pink, COLORS.lime];
      for (let i = 0; i < 6; i += 1) {
        const a = -Math.PI * 0.9 + (i / 5) * Math.PI * 1.8;
        const d = 46 + v * 78;
        sparkle(
          ANIM_WOBBLET_X + Math.cos(a) * d,
          ANIM_WOBBLET_Y - 40 + Math.sin(a) * d * 0.8,
          13 * (1 - v),
          cols[i % 4],
          (1 - v) * 0.95,
        );
      }
    }
  }

  // Nib (drawNib adds the carried Wobblet when hasLoot is true).
  if (onScreen) {
    ctx.save();
    ctx.translate(nibX, ANIM_NIB_Y);
    ctx.scale(ANIM_NIB_SCALE, ANIM_NIB_SCALE);
    const state: PlayerState = {
      x: 0,
      y: 0,
      vx: 200,
      vy: 52,
      r: 18,
      facing: { x: 0.96, y: 0.26 },
      hearts: 3,
      invuln: 0,
    };
    drawNib(ctx, state, nibTime, true, attached);
    ctx.restore();
  }

  // Wobblet arcs from the nook spot onto Nib's head during the grab.
  if (t >= ANIM_GRAB_T && t < ANIM_ATTACH_T) {
    const u = (t - ANIM_GRAB_T) / (ANIM_ATTACH_T - ANIM_GRAB_T);
    const e = u * u * (3 - 2 * u);
    const px = ANIM_WOBBLET_X + (headX - ANIM_WOBBLET_X) * e;
    const py = ANIM_WOBBLET_Y + (headY - ANIM_WOBBLET_Y) * e - Math.sin(Math.PI * u) * 42;
    drawWobblet(ctx, px, py, ANIM_WOBBLET_SCALE + (ANIM_CARRY_SCALE - ANIM_WOBBLET_SCALE) * e, 0.35, {
      lookX: 0,
      lookY: 0,
      shadow: false,
    });
  }

  // Grab burst: two rings and a spray of confetti from the grab point.
  if (t >= ANIM_GRAB_T && t < ANIM_GRAB_T + 0.5) {
    const u = (t - ANIM_GRAB_T) / 0.5;
    const bx = ANIM_WOBBLET_X;
    const by = ANIM_WOBBLET_Y - 26;
    ctx.save();
    ctx.globalAlpha = (1 - u) * 0.95;
    ctx.strokeStyle = COLORS.lime;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(bx, by, 34 + u * 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = (1 - u) * 0.8;
    ctx.strokeStyle = COLORS.cream;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(bx, by, 20 + u * 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const cols = [COLORS.yellow, COLORS.pink, COLORS.lime, COLORS.cream, COLORS.teal];
    for (let i = 0; i < 12; i += 1) {
      const a = -Math.PI * 0.92 + (i / 11) * Math.PI * 0.84 + (i % 2 === 0 ? -0.1 : 0.1);
      const speed = 150 + (i % 4) * 34;
      const px = bx + Math.cos(a) * speed * u;
      const py = by + Math.sin(a) * speed * u + 210 * u * u;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - u * 1.05);
      ctx.translate(px, py);
      ctx.rotate(u * 6 + i);
      ctx.fillStyle = cols[i % 5];
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-7, -5, 14, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Twinkles around the carried Wobblet during the run out.
  if (attached) {
    const fadeIn = animUnit((t - ANIM_ATTACH_T) / 0.08);
    const tw = 0.5 + 0.5 * Math.sin(t * 22);
    sparkle(headX + 54, headY - 4 + 8 * Math.sin(t * 14), 11 + tw * 5, COLORS.yellow, 0.9 * fadeIn);
    sparkle(headX - 50, headY + 24, 8 + (1 - tw) * 4, COLORS.pink, 0.85 * fadeIn);
  }

  vignette(628, 628, 0.42);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// CrazyGames covers: 800x1200 (2:3) and 800x800 (1:1), same key-art style, title only
// ---------------------------------------------------------------------------

function drawTitleLogo(cx: number, cy: number, fontSize: number, rotation: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `900 ${fontSize}px ${FONT_DISPLAY}`;
  const rotWidth = ctx.measureText('ROT ').width;
  const raidWidth = ctx.measureText('RAID').width;
  const total = rotWidth + raidWidth;
  const left = -total / 2;
  const drawWord = (word: string, x: number, fill: string | CanvasGradient): void => {
    ctx.textAlign = 'left';
    ctx.lineWidth = fontSize * 0.13;
    ctx.strokeStyle = '#12092c';
    ctx.strokeText(word, x, fontSize * 0.06);
    ctx.fillStyle = '#12092c';
    ctx.fillText(word, x + fontSize * 0.03, fontSize * 0.095);
    ctx.fillStyle = fill;
    ctx.fillText(word, x, 0);
  };
  const limeGradient = ctx.createLinearGradient(0, -fontSize * 0.48, 0, fontSize * 0.51);
  limeGradient.addColorStop(0, '#e6ffad');
  limeGradient.addColorStop(0.5, '#b8ff4f');
  limeGradient.addColorStop(1, '#6cc72b');
  drawWord('ROT', left, COLORS.cream);
  drawWord('RAID', left + rotWidth, limeGradient);
  ctx.restore();
}

function drawCoverSparkles(points: Array<[number, number, number, string, number]>): void {
  for (const [x, y, size, color, alpha] of points) {
    sparkle(x, y, size, color, alpha);
  }
}

function drawPortraitCover(): void {
  const W = 800;
  const H = 1200;
  canvas.width = W;
  canvas.height = H;

  background(W, H);
  glow(400, 900, 560, COLORS.lime, 0.2);
  glow(80, 200, 380, COLORS.pink, 0.18);
  glow(730, 300, 360, COLORS.teal, 0.15);

  checkerPanel(24, 500, 764, 720, 60, -0.03);

  drawTitleLogo(400, 168, 132, -0.024);

  // Traps above and below Nib.
  whirlAt(128, 690, 146, 1.1, T_WHIRL);
  gateAt(672, 508, 46, 248, 1.02, T_GATE_CLOSED);
  geyserAt(586, 1022, 88, 1.0, T_GEYSER);
  glow(700, 800, 150, COLORS.lime, 0.22);

  speedStreaks(
    [
      [256, 892, 70, 15, 0.42],
      [240, 930, 90, 10, 0.3],
      [258, 966, 58, 7, 0.22],
    ],
    COLORS.teal,
  );
  player(392, 902, 0.95, -0.3, 5.1, true, true);

  drawCoverSparkles([
    [398, 700, 20, COLORS.yellow, 0.95],
    [298, 772, 13, COLORS.cream, 0.9],
    [494, 786, 14, COLORS.pink, 0.9],
    [560, 716, 11, COLORS.lime, 0.85],
    [688, 868, 13, COLORS.yellow, 0.8],
    [150, 980, 12, COLORS.cream, 0.7],
    [716, 1060, 11, COLORS.lime, 0.7],
  ]);

  vignette(W, H, 0.45);
}

function drawSquareCover(): void {
  const W = 800;
  const H = 800;
  canvas.width = W;
  canvas.height = H;

  background(W, H);
  glow(380, 620, 440, COLORS.lime, 0.2);
  glow(70, 150, 320, COLORS.pink, 0.18);
  glow(730, 240, 320, COLORS.teal, 0.15);

  checkerPanel(22, 330, 760, 470, 56, -0.03);

  drawTitleLogo(400, 128, 126, -0.024);

  whirlAt(126, 488, 138, 1.04, T_WHIRL);
  gateAt(686, 372, 44, 232, 0.96, T_GATE_CLOSED);
  geyserAt(604, 652, 80, 0.94, T_GEYSER);
  glow(720, 560, 140, COLORS.lime, 0.22);

  speedStreaks(
    [
      [252, 604, 66, 14, 0.42],
      [238, 638, 84, 9, 0.3],
      [254, 670, 54, 7, 0.22],
    ],
    COLORS.teal,
  );
  player(388, 612, 0.95, -0.28, 4.4, true, true);

  drawCoverSparkles([
    [396, 438, 18, COLORS.yellow, 0.95],
    [306, 502, 12, COLORS.cream, 0.9],
    [486, 514, 13, COLORS.pink, 0.9],
    [540, 452, 10, COLORS.lime, 0.85],
    [700, 606, 12, COLORS.yellow, 0.8],
    [160, 690, 11, COLORS.cream, 0.7],
    [722, 720, 10, COLORS.lime, 0.7],
  ]);

  vignette(W, H, 0.45);
}

/**
 * 1080x1620 background for the CrazyGames 2:3 portrait preview video. The gameplay
 * screen sits in the dark window at x=38..1042, y=470..1035 (16:9), so the portrait
 * video shows real gameplay in a full-art portrait frame with no black bars.
 */
function drawPortraitVideoFrame(): void {
  const W = 1080;
  const H = 1620;
  canvas.width = W;
  canvas.height = H;

  ctx.save();
  ctx.scale(W / 800, H / 1200);

  background(800, 1200);
  glow(80, 150, 380, COLORS.pink, 0.18);
  glow(730, 180, 360, COLORS.teal, 0.15);
  glow(400, 1010, 520, COLORS.lime, 0.2);

  drawTitleLogo(400, 168, 124, -0.024);

  // Dark 16:9 window: x 28..772, y 348..766 in design space.
  const wx = 28;
  const wy = 348;
  const ww = 744;
  const wh = 419;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, .6)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#0b0620';
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, 22);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(12, 6, 30, .95)';
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, 22);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(184, 255, 79, .7)';
  ctx.beginPath();
  ctx.roundRect(wx - 5, wy - 5, ww + 10, wh + 10, 26);
  ctx.stroke();

  // Lower art band: checker floor, Nib sprinting with Wobblet, traps behind.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 778, 800, 422);
  ctx.clip();
  checkerPanel(16, 764, 776, 520, 58, -0.03);
  whirlAt(118, 1060, 132, 0.98, T_WHIRL);
  geyserAt(668, 1078, 80, 0.94, T_GEYSER);
  glow(700, 930, 150, COLORS.lime, 0.22);
  speedStreaks(
    [
      [258, 1052, 58, 13, 0.42],
      [244, 1084, 76, 9, 0.3],
      [260, 1116, 48, 7, 0.22],
    ],
    COLORS.teal,
  );
  player(396, 1084, 0.95, -0.28, 3.7, true, true);
  drawCoverSparkles([
    [402, 930, 16, COLORS.yellow, 0.95],
    [300, 992, 11, COLORS.cream, 0.9],
    [500, 1004, 12, COLORS.pink, 0.9],
    [560, 940, 10, COLORS.lime, 0.85],
    [724, 1016, 11, COLORS.yellow, 0.8],
    [150, 972, 10, COLORS.cream, 0.7],
  ]);
  ctx.restore();

  ctx.restore();
  vignette(W, H, 0.4);
}

const which = new URLSearchParams(location.search).get('art') ?? 'key';
if (which === 'key') {
  drawKeyArt();
} else if (which === 'poki') {
  drawPokiSquare();
} else if (which === 'icon') {
  drawIcon();
} else if (which === 'cover-portrait') {
  drawPortraitCover();
} else if (which === 'cover-square') {
  drawSquareCover();
} else if (which === 'frame-portrait') {
  drawPortraitVideoFrame();
} else if (which === 'anim') {
  drawAnimFrame(0);
  (window as unknown as { __animInfo?: { loop: number; fps: number; frames: number } }).__animInfo = {
    loop: ANIM_LOOP,
    fps: ANIM_FPS,
    frames: Math.round(ANIM_LOOP * ANIM_FPS),
  };
  (window as unknown as { __drawAnimFrame?: (t: number) => void }).__drawAnimFrame = drawAnimFrame;
} else {
  throw new Error(`Unknown art board: ${which}`);
}

// Signal to the capture script that the canvas is painted.
(window as unknown as { __artReady?: boolean }).__artReady = true;
