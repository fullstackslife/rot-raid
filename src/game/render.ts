import { COLORS, FONT_DISPLAY, FONT_UI, PHYSICS, VIEW } from './config';
import {
  clamp,
  distance,
  lerp,
  normalize,
  easeInOutCubic,
} from './geometry';
import { formatClock, formatScore } from './scoring';
import { effectiveTrapPose } from './tools';
import type { ChompGatePose, GeyserPose, WhirlvinePose } from './traps';
import type {
  BlockState,
  ChompGateTrap,
  FloatingText,
  GamePhase,
  GeyserTrap,
  LevelDef,
  LevelTrap,
  LootCharacterDef,
  Particle,
  PlayerState,
  Wall,
  WhirlvineTrap,
} from './types';

export interface RenderState {
  phase: GamePhase;
  visualTime: number;
  runTime: number;
  timeLeft: number;
  player: PlayerState;
  hasLoot: boolean;
  best: number;
  /** Short HUD tag such as "LEVEL 3/10". Empty for the classic raid. */
  levelTag: string;
  level: LevelDef;
  loot: LootCharacterDef;
  blocks: readonly BlockState[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  shake: number;
  hitFlash: number;
  tip: string | null;
}

export interface WobbletDrawOptions {
  lookX?: number;
  lookY?: number;
  shadow?: boolean;
}

// ---------------------------------------------------------------------------
// Small drawing helpers
// ---------------------------------------------------------------------------

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const value = Number.parseInt(clean, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Rounded rectangle path. Call fill()/stroke() after this. */
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2));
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

function fillRR(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string,
  stroke?: string,
  lineWidth = 0,
): void {
  rr(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, hexToRgba(color, alpha));
  gradient.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function setFont(
  ctx: CanvasRenderingContext2D,
  size: number,
  weight: number | string,
  family: string,
): void {
  ctx.font = `${weight} ${size}px ${family}`;
}

function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = size;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.34);
  ctx.bezierCurveTo(x, y + s * 0.04, x - s * 0.5, y, x - s * 0.5, y + s * 0.32);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.58, x, y + s * 0.78, x, y + s * 0.94);
  ctx.bezierCurveTo(x, y + s * 0.78, x + s * 0.5, y + s * 0.58, x + s * 0.5, y + s * 0.32);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y + s * 0.04, x, y + s * 0.34);
  ctx.closePath();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, filled: boolean): void {
  ctx.save();
  ctx.lineJoin = 'round';
  heartPath(ctx, x, y, size);
  ctx.fillStyle = filled ? COLORS.red : 'rgba(255,255,255,.08)';
  ctx.fill();
  ctx.strokeStyle = filled ? COLORS.outline : 'rgba(255,255,255,.2)';
  ctx.lineWidth = filled ? 3 : 2;
  ctx.stroke();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,.42)';
    ctx.beginPath();
    ctx.ellipse(x - size * 0.2, y + size * 0.26, size * 0.1, size * 0.06, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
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

// ---------------------------------------------------------------------------
// Original cast: Wobblet and Nib
// ---------------------------------------------------------------------------

export function drawWobblet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number,
  options: WobbletDrawOptions = {},
): void {
  const lookX = clamp(options.lookX ?? 0, -5, 5);
  const lookY = clamp(options.lookY ?? 0, -4, 4);
  const shadow = options.shadow ?? true;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (shadow) {
    ctx.fillStyle = 'rgba(8, 4, 24, .34)';
    ctx.beginPath();
    ctx.ellipse(0, 40, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const squash = Math.sin(time * 3.4) * 0.045;

  // Feet
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 4;
  ctx.fillStyle = '#62bd38';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 17, 35, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Waving arms, drawn behind the body
  ctx.fillStyle = '#8ee83e';
  ctx.save();
  ctx.translate(-35, 8);
  ctx.rotate(Math.sin(time * 5) * 0.35 - 0.3);
  rr(ctx, -7, -6, 14, 18, 7);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(35, 8);
  ctx.rotate(-Math.sin(time * 5) * 0.35 + 0.3);
  rr(ctx, -7, -6, 14, 18, 7);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tuft
  ctx.fillStyle = COLORS.lime;
  ctx.beginPath();
  ctx.moveTo(-10, -31);
  ctx.lineTo(-13, -48);
  ctx.lineTo(-2, -39);
  ctx.lineTo(4, -52);
  ctx.lineTo(11, -37);
  ctx.lineTo(19, -45);
  ctx.lineTo(15, -29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jelly body
  ctx.save();
  ctx.scale(1 + squash, 1 - squash);
  ctx.beginPath();
  ctx.moveTo(-36, 4);
  ctx.bezierCurveTo(-40, -24, -22, -38, 0, -36);
  ctx.bezierCurveTo(26, -38, 42, -20, 38, 6);
  ctx.bezierCurveTo(36, 30, 18, 38, 0, 36);
  ctx.bezierCurveTo(-22, 38, -38, 28, -36, 4);
  ctx.closePath();
  const bodyGradient = ctx.createLinearGradient(-20, -38, 20, 38);
  bodyGradient.addColorStop(0, '#d6ff75');
  bodyGradient.addColorStop(0.55, COLORS.lime);
  bodyGradient.addColorStop(1, '#7bd735');
  ctx.fillStyle = bodyGradient;
  ctx.fill();
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 4.2;
  ctx.stroke();

  // Body highlight
  ctx.fillStyle = 'rgba(255, 255, 255, .38)';
  ctx.beginPath();
  ctx.ellipse(-16, -21, 10, 6, -0.55, 0, Math.PI * 2);
  ctx.fill();

  // Cheeks
  ctx.fillStyle = 'rgba(255, 93, 177, .72)';
  ctx.beginPath();
  ctx.ellipse(-26, 12, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(26, 12, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Big one-eyed face
  ctx.fillStyle = '#fff8ea';
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -4, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1b1235';
  ctx.beginPath();
  ctx.arc(lookX, -4 + lookY, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lookX - 2.6, -6.6 + lookY, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-7, 17);
  ctx.quadraticCurveTo(0, 23, 7, 17);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function drawNib(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number,
  moving: boolean,
  hasLoot: boolean,
): void {
  const { x, y, facing } = player;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ground shadow
  ctx.fillStyle = 'rgba(8, 4, 24, .38)';
  ctx.beginPath();
  ctx.ellipse(0, 21, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = moving ? Math.sin(time * 18) * 2.2 : Math.sin(time * 3) * 1.2;
  const backX = -facing.x;
  const backY = -facing.y;

  // Orange scarf trails behind Nib
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(backX * 11, 2 + backY * 7);
  ctx.quadraticCurveTo(
    backX * 26 - backY * 8,
    5 + backY * 14 + Math.sin(time * 11) * 4,
    backX * 38 - backY * 6,
    3 + backY * 20 + Math.sin(time * 11 + 1) * 5,
  );
  ctx.stroke();
  ctx.strokeStyle = COLORS.orange;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Feet
  ctx.fillStyle = COLORS.tealDark;
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(-9, 18 + bob * 0.4, 8, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(9, 18 - bob * 0.4, 8, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hooded body
  const by = bob - 3;
  rr(ctx, -20, by - 20, 40, 44, 16);
  const bodyGradient = ctx.createLinearGradient(0, by - 22, 0, by + 24);
  bodyGradient.addColorStop(0, '#5cf7df');
  bodyGradient.addColorStop(1, '#179d9e');
  ctx.fillStyle = bodyGradient;
  ctx.fill();
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, .16)';
  ctx.beginPath();
  ctx.ellipse(0, by + 10, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arms
  ctx.fillStyle = '#32d9c3';
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(-22, by + 3, 7, 10, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(22, by + 3, 7, 10, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Face
  const fx = facing.x * 3.5;
  const fy = facing.y * 2.5;
  ctx.fillStyle = '#fff4dc';
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(fx, by - 8 + fy, 15, 12.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 93, 177, .55)';
  ctx.beginPath();
  ctx.ellipse(fx - 9.5, by - 4 + fy, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(fx + 9.5, by - 4 + fy, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes look where Nib is moving
  ctx.fillStyle = '#1b1235';
  const eyeX = fx + facing.x * 2.6;
  const eyeY = by - 10 + fy + facing.y * 2.2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(eyeX + side * 5.5, eyeY, 2.7, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(eyeX + side * 5.5 - 0.9, eyeY - 1.4, 0.95, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smile
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.arc(fx + facing.x * 1.6, by - 5.2 + fy + facing.y * 1.6, 3.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Carried Wobblet sits on Nib's head
  if (hasLoot) {
    drawWobblet(ctx, 0, by - 43, 0.62, time * 1.3, {
      lookX: facing.x * 3,
      lookY: facing.y * 2,
      shadow: false,
    });
    ctx.fillStyle = '#fff4dc';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 13, by - 25, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Base floor and pads
// ---------------------------------------------------------------------------

function drawFloor(ctx: CanvasRenderingContext2D, level: LevelDef): void {
  const bg = ctx.createRadialGradient(640, 360, 60, 640, 360, 780);
  bg.addColorStop(0, '#281b55');
  bg.addColorStop(1, COLORS.bgDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  rr(ctx, 28, 92, 1224, 606, 32);
  ctx.clip();
  ctx.fillStyle = COLORS.floorB;
  ctx.fillRect(28, 92, 1224, 606);

  // Checkered pantry tiles inside the walls
  ctx.save();
  ctx.beginPath();
  ctx.rect(40, 102, 1200, 580);
  ctx.clip();
  for (let row = 0; row < 10; row += 1) {
    for (let col = 0; col < 20; col += 1) {
      if ((row + col) % 2 === 0) {
        ctx.fillStyle = COLORS.floorA;
        ctx.fillRect(40 + col * 64, 102 + row * 64, 64, 64);
      }
    }
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, .032)';
  ctx.lineWidth = 1;
  for (let col = 0; col <= 20; col += 1) {
    ctx.beginPath();
    ctx.moveTo(40 + col * 64, 102);
    ctx.lineTo(40 + col * 64, 682);
    ctx.stroke();
  }
  for (let row = 0; row <= 10; row += 1) {
    ctx.beginPath();
    ctx.moveTo(40, 102 + row * 64);
    ctx.lineTo(1240, 102 + row * 64);
    ctx.stroke();
  }

  // Soft floor glows mark the start, Wobblet, the exit and each trap
  drawGlow(ctx, level.start.x, level.start.y, 190, COLORS.teal, 0.16);
  drawGlow(ctx, level.loot.x, level.loot.y, 210, COLORS.lime, 0.14);
  drawGlow(ctx, level.exit.x, level.exit.y, 150, COLORS.lime, 0.12);
  for (const trap of level.traps) {
    if (trap.type === 'geyser') {
      drawGlow(ctx, trap.x, trap.y, 170, COLORS.purple, 0.12);
    } else if (trap.type === 'whirlvine') {
      drawGlow(ctx, trap.x, trap.y, trap.reach + 30, COLORS.red, 0.08);
    }
  }

  // Grime splats
  const splats: Array<[number, number, number, number, string, number]> = [
    [265, 468, 44, 26, COLORS.purple, 0.1],
    [610, 154, 58, 30, COLORS.lime, 0.055],
    [916, 604, 52, 28, COLORS.pink, 0.075],
    [1148, 182, 42, 32, COLORS.teal, 0.07],
    [966, 402, 36, 24, COLORS.yellow, 0.05],
  ];
  for (const [x, y, rx, ry, color, alpha] of splats) {
    ctx.fillStyle = hexToRgba(color, alpha);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + rx * 0.95, y + ry * 0.35, rx * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Level name watermarked on the floor, wrapped to at most two short lines
  ctx.save();
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = COLORS.cream;
  setFont(ctx, 20, 900, FONT_DISPLAY);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lines = wrapFloorName(level.name.toUpperCase());
  lines.forEach((line, index) => {
    ctx.fillText(line, 62, 176 + index * 25);
  });
  ctx.restore();
  ctx.restore();
}

/** Splits a level name into at most two lines of about 12 characters each. */
function wrapFloorName(name: string): string[] {
  if (name.length <= 13) {
    return [name];
  }
  const words = name.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > 13 && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) {
    lines.push(current);
  }
  if (lines.length > 2) {
    return [lines.slice(0, 2).join(' ').slice(0, 16), lines.slice(2).join(' ').slice(0, 16)];
  }
  return lines;
}

function drawStartPad(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const x = s.level.start.x - 68;
  const y = s.level.start.y - 54;
  const w = 136;
  const h = 98;
  fillRR(ctx, x, y, w, h, 22, hexToRgba(COLORS.teal, 0.11), hexToRgba(COLORS.teal, 0.55), 2.5);
  ctx.save();
  ctx.setLineDash([8, 8]);
  rr(ctx, x + 9, y + 9, w - 18, h - 18, 15);
  ctx.strokeStyle = hexToRgba(COLORS.teal, 0.25);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(10, 5, 28, .8)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.fillStyle = hexToRgba(COLORS.teal, 0.95);
  setFont(ctx, 14, 900, FONT_UI);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('START', x + w / 2, y - 15);
  ctx.fillText('START', x + w / 2, y - 15);
  ctx.restore();
}

function drawExitPad(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const pad = s.level.exit.pad;
  const cx = pad.x + pad.w / 2;
  const cy = pad.y + pad.h / 2;
  const unlocked = s.hasLoot;
  const pulse = 0.5 + 0.5 * Math.sin(s.visualTime * 5);

  if (!unlocked) {
    fillRR(ctx, pad.x, pad.y, pad.w, pad.h, 24, 'rgba(12, 8, 32, .58)', hexToRgba(COLORS.purple, 0.45), 2.5);
    ctx.save();
    ctx.fillStyle = hexToRgba(COLORS.muted, 0.85);
    setFont(ctx, 13, 900, FONT_UI);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOCKED', cx, cy - 24);

    // Padlock icon
    ctx.strokeStyle = hexToRgba(COLORS.muted, 0.85);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 11, Math.PI, 0);
    ctx.stroke();
    fillRR(ctx, cx - 16, cy - 2, 32, 26, 7, hexToRgba(COLORS.purple, 0.55), hexToRgba(COLORS.muted, 0.6), 2.5);
    ctx.fillStyle = hexToRgba(COLORS.bgDeep, 0.85);
    ctx.beginPath();
    ctx.arc(cx, cy + 9, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 2, cy + 10, 4, 8);
    ctx.restore();
    return;
  }

  fillRR(
    ctx,
    pad.x,
    pad.y,
    pad.w,
    pad.h,
    24,
    hexToRgba(COLORS.lime, 0.18 + pulse * 0.1),
    COLORS.lime,
    3.5,
  );
  ctx.save();
  ctx.setLineDash([9, 9]);
  ctx.lineDashOffset = -s.visualTime * 26;
  rr(ctx, pad.x - 7, pad.y - 7, pad.w + 14, pad.h + 14, 30);
  ctx.strokeStyle = hexToRgba(COLORS.lime, 0.32 + pulse * 0.25);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = COLORS.lime;
  setFont(ctx, 30, 900, FONT_DISPLAY);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, cy - 18);

  // Upward chevrons
  ctx.strokeStyle = COLORS.cream;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i += 1) {
    const yy = cy + 24 + i * 20 - pulse * 4;
    ctx.globalAlpha = 0.95 - i * 0.28;
    ctx.beginPath();
    ctx.moveTo(cx - 18, yy + 10);
    ctx.lineTo(cx, yy - 6);
    ctx.lineTo(cx + 18, yy + 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLootNook(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const { loot } = s.level;

  // Rug under Wobblet
  const rugX = loot.x - 93;
  const rugY = loot.y - 72;
  fillRR(ctx, rugX, rugY, 186, 148, 18, hexToRgba(COLORS.pink, 0.075), hexToRgba(COLORS.pink, 0.25), 2.5);
  ctx.save();
  ctx.setLineDash([7, 7]);
  rr(ctx, rugX + 10, rugY + 10, 166, 128, 13);
  ctx.strokeStyle = hexToRgba(COLORS.pink, 0.22);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Spotlight and pedestal
  drawGlow(ctx, loot.x, loot.y + 2, 150, COLORS.lime, s.hasLoot ? 0.07 : 0.25);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 4, 24, .34)';
  ctx.beginPath();
  ctx.ellipse(loot.x, loot.y + 42, 46, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hexToRgba(COLORS.lime, 0.12);
  ctx.strokeStyle = hexToRgba(COLORS.lime, 0.42);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(loot.x, loot.y + 38, 46, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Label above the nook
  const label = s.hasLoot ? 'EMPTY!' : s.loot.name.toUpperCase();
  const labelColor = s.hasLoot ? COLORS.muted : COLORS.pink;
  const labelWidth = 108;
  const labelY = Math.max(120, loot.y - 70);
  fillRR(
    ctx,
    loot.x - labelWidth / 2,
    labelY - 12,
    labelWidth,
    24,
    12,
    'rgba(12, 7, 32, .86)',
    hexToRgba(labelColor, 0.65),
    2,
  );
  ctx.save();
  ctx.fillStyle = labelColor;
  setFont(ctx, 13, 900, FONT_UI);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, loot.x, labelY + 1);
  ctx.restore();

  if (!s.hasLoot) {
    // Twinkles around the treasure
    const twinkles: Array<[number, number, number, string]> = [
      [-62, -24, 9, COLORS.yellow],
      [58, -8, 7, COLORS.cream],
      [-48, 38, 6, COLORS.lime],
      [66, 32, 8, COLORS.pink],
      [22, -48, 6, COLORS.cream],
    ];
    twinkles.forEach(([dx, dy, size, color], index) => {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(s.visualTime * 2.6 + index * 1.3));
      drawSparkle(ctx, loot.x + dx, loot.y + dy, size, color, alpha);
    });
  }
}

// ---------------------------------------------------------------------------
// Trap floor markings, walls, and trap bodies
// ---------------------------------------------------------------------------

function drawTrapZones(ctx: CanvasRenderingContext2D, s: RenderState, trapTime: number): void {
  ctx.save();
  rr(ctx, 28, 92, 1224, 606, 32);
  ctx.clip();

  for (const trap of s.level.traps) {
    const pose = effectiveTrapPose(trap, trapTime, s.blocks);

    if (trap.type === 'whirlvine' && pose.type === 'whirlvine') {
      const active = pose.phase === 'spinning';
      const windup = pose.phase === 'windup';
      const pulse = 0.5 + 0.5 * Math.sin(s.visualTime * 16);
      ctx.save();
      ctx.beginPath();
      ctx.arc(trap.x, trap.y, trap.reach, 0, Math.PI * 2);
      ctx.fillStyle = active
        ? hexToRgba(COLORS.red, 0.085)
        : windup
          ? hexToRgba(COLORS.yellow, 0.08 + pulse * 0.07)
          : 'rgba(255, 83, 100, 0.035)';
      ctx.fill();
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = active ? -s.visualTime * 90 : 0;
      ctx.strokeStyle = active
        ? hexToRgba(COLORS.orange, 0.62)
        : windup
          ? hexToRgba(COLORS.yellow, 0.72 + pulse * 0.25)
          : hexToRgba(COLORS.red, 0.24);
      ctx.lineWidth = active ? 4 : 3;
      ctx.stroke();
      ctx.restore();
    } else if (trap.type === 'geyser' && pose.type === 'geyser') {
      const warning = pose.phase === 'warn';
      const blasting = pose.phase === 'blast';
      const pulse = 0.5 + 0.5 * Math.sin(s.visualTime * 18);
      ctx.save();
      ctx.beginPath();
      ctx.arc(trap.x, trap.y, trap.radius, 0, Math.PI * 2);
      ctx.fillStyle = blasting
        ? hexToRgba(COLORS.purple, 0.16)
        : warning
          ? hexToRgba(COLORS.yellow, 0.06 + pulse * 0.06)
          : hexToRgba(COLORS.purple, 0.06);
      ctx.fill();
      ctx.setLineDash([10, 9]);
      ctx.strokeStyle = blasting
        ? hexToRgba(COLORS.pink, 0.7)
        : warning
          ? hexToRgba(COLORS.yellow, 0.65 + pulse * 0.3)
          : hexToRgba(COLORS.purple, 0.35);
      ctx.lineWidth = warning || blasting ? 4 : 3;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawTrapLabels(ctx: CanvasRenderingContext2D, level: LevelDef): void {
  ctx.save();
  ctx.textBaseline = 'middle';
  setFont(ctx, 14, 900, FONT_UI);
  ctx.fillStyle = 'rgba(255, 244, 220, .62)';
  ctx.strokeStyle = 'rgba(10, 5, 28, .8)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';

  for (const trap of level.traps) {
    let x = trap.x;
    let y = trap.y;
    if (trap.type === 'whirlvine') {
      y += trap.reach + 24;
      ctx.textAlign = 'center';
    } else if (trap.type === 'geyser') {
      y += trap.radius + 24;
      ctx.textAlign = 'center';
    } else {
      // Centered under the gate gap.
      x += trap.w / 2;
      y += trap.h + 26;
      ctx.textAlign = 'center';
    }
    ctx.strokeText(trap.label.toUpperCase(), x, y);
    ctx.fillText(trap.label.toUpperCase(), x, y);
  }
  ctx.restore();
}

function drawWall(ctx: CanvasRenderingContext2D, wall: Wall): void {
  ctx.save();
  ctx.lineJoin = 'round';
  const radius = wall.kind === 'outer' ? 8 : 7;

  // Drop shadow
  rr(ctx, wall.x, wall.y + 5, wall.w, wall.h, radius);
  ctx.fillStyle = 'rgba(8, 4, 24, .46)';
  ctx.fill();

  let body: string = COLORS.wall;
  if (wall.kind === 'shelf') body = '#3a2b5f';
  if (wall.kind === 'crate') body = COLORS.wood;
  rr(ctx, wall.x, wall.y, wall.w, wall.h, radius);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3;
  ctx.stroke();

  const horizontal = wall.w >= wall.h;

  if (wall.kind === 'outer' || wall.kind === 'wall') {
    ctx.fillStyle = 'rgba(255, 255, 255, .13)';
    if (horizontal) {
      rr(ctx, wall.x + 5, wall.y + 3, wall.w - 10, Math.min(6, wall.h * 0.34), 3);
    } else {
      rr(ctx, wall.x + 3, wall.y + 5, Math.min(6, wall.w * 0.34), wall.h - 10, 3);
    }
    ctx.fill();

    // Bolts on longer wall sections
    if (Math.max(wall.w, wall.h) > 80) {
      ctx.fillStyle = 'rgba(15, 8, 38, .42)';
      if (horizontal) {
        for (let x = wall.x + 18; x < wall.x + wall.w - 12; x += 56) {
          ctx.beginPath();
          ctx.arc(x, wall.y + wall.h / 2 + 1, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        for (let y = wall.y + 18; y < wall.y + wall.h - 12; y += 56) {
          ctx.beginPath();
          ctx.arc(wall.x + wall.w / 2, y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (wall.kind === 'shelf') {
    // Tiny jars on the pantry shelf
    const jarColors = [COLORS.teal, COLORS.pink, COLORS.yellow, COLORS.lime, COLORS.orange, COLORS.purple];
    for (let x = wall.x + 20, i = 0; x < wall.x + wall.w - 12; x += 32, i += 1) {
      const jarColor = jarColors[i % jarColors.length];
      fillRR(ctx, x - 8, wall.y + 8, 16, wall.h - 14, 5, jarColor, COLORS.outline, 2);
      fillRR(ctx, x - 9, wall.y + 4, 18, 6, 2.5, '#3b2c62', COLORS.outline, 1.8);
      ctx.fillStyle = 'rgba(255, 255, 255, .36)';
      ctx.fillRect(x - 4.5, wall.y + 12, 2.5, wall.h - 22);
    }
  } else {
    // Crate slats
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wall.x + 11, wall.y + 11);
    ctx.lineTo(wall.x + wall.w - 11, wall.y + wall.h - 11);
    ctx.moveTo(wall.x + wall.w - 11, wall.y + 11);
    ctx.lineTo(wall.x + 11, wall.y + wall.h - 11);
    ctx.stroke();
    ctx.strokeStyle = COLORS.woodLight;
    ctx.lineWidth = 3;
    ctx.stroke();
    rr(ctx, wall.x + 6, wall.y + 6, wall.w - 12, wall.h - 12, 3);
    ctx.strokeStyle = hexToRgba(COLORS.woodLight, 0.5);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWhirlvine(ctx: CanvasRenderingContext2D, trap: WhirlvineTrap, pose: WhirlvinePose, time: number): void {
  const active = pose.phase === 'spinning';
  const windup = pose.phase === 'windup';
  const reach = trap.reach;

  ctx.save();
  ctx.translate(trap.x, trap.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Pot shadow
  ctx.fillStyle = 'rgba(8, 4, 24, .4)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 40, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating arm
  ctx.save();
  ctx.rotate(pose.angle + (windup ? Math.sin(time * 72) * 0.055 : 0));

  if (active) {
    ctx.strokeStyle = hexToRgba(COLORS.orange, 0.24);
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(reach, 0);
    ctx.stroke();
  }

  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 19;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(reach, 0);
  ctx.stroke();

  ctx.strokeStyle = active ? '#ff7b54' : windup ? '#e2c552' : '#45b868';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(reach, 0);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, .2)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(12, -3);
  ctx.lineTo(reach - 18, -3);
  ctx.stroke();

  // Thorns along the vine
  for (let d = 34; d < reach - 16; d += 34) {
    ctx.save();
    ctx.translate(d, 0);
    ctx.fillStyle = active ? COLORS.yellow : '#2b8f50';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-6, side * 7);
      ctx.lineTo(6, side * 7);
      ctx.lineTo(0, side * 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bulb tip with a face
  ctx.fillStyle = active ? COLORS.orange : '#ff6b6b';
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(reach, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, .45)';
  ctx.beginPath();
  ctx.ellipse(reach - 6, -7, 6, 4, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.outline;
  ctx.beginPath();
  ctx.arc(reach - 5.5, -2, 2.4, 0, Math.PI * 2);
  ctx.arc(reach + 6, -2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(reach - 3, 7);
  ctx.lineTo(reach + 4, 5);
  ctx.stroke();

  ctx.restore();

  // Pot body drawn after the arm so the arm looks rooted inside it
  ctx.fillStyle = '#3c2c68';
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 10, 36, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5a4890';
  ctx.beginPath();
  ctx.ellipse(0, 2, 29, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Leaves around the rim
  ctx.fillStyle = '#45b868';
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3;
  for (const angle of [-2.35, -1.25, 0.2, 1.3]) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(24, 0, 14, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Golden hub
  ctx.fillStyle = '#ffcf5c';
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (windup || active) {
    ctx.strokeStyle = active ? COLORS.yellow : COLORS.orange;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 33 + Math.sin(time * 20) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawGeyser(ctx: CanvasRenderingContext2D, trap: GeyserTrap, pose: GeyserPose, time: number): void {
  const { x, y, radius } = trap;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Vent
  ctx.fillStyle = 'rgba(8, 4, 24, .42)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 54, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3d2c69';
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y, 49, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1d143d';
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 38, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grate bars
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 36, 28, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = '#6e5aa5';
  ctx.lineWidth = 6;
  for (const offset of [-20, -7, 7, 20]) {
    ctx.beginPath();
    ctx.moveTo(x + offset, y - 34);
    ctx.lineTo(x + offset, y + 36);
    ctx.stroke();
  }
  ctx.restore();

  if (pose.phase === 'idle') {
    ctx.fillStyle = hexToRgba(COLORS.purple, 0.24 + 0.1 * Math.sin(time * 3));
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 27, 19, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose.phase === 'warn') {
    const p = pose.progress;
    const bulge = 26 + p * 10;
    ctx.fillStyle = hexToRgba(COLORS.purple, 0.55 + p * 0.25);
    ctx.strokeStyle = COLORS.pink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y + 2 - p * 4, bulge, bulge * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rising bubbles telegraph the burst clearly
    for (let i = 0; i < 5; i += 1) {
      const rise = (time * 2.8 + i * 0.23) % 1;
      const bubbleX = x + Math.sin(i * 2.1 + time * 4) * 24;
      const bubbleY = y + 20 - rise * 52;
      const bubbleRadius = (5 + (i % 3) * 2) * (0.65 + rise * 0.45);
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? COLORS.lime : COLORS.pink, (1 - rise) * 0.9);
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bubbleX, bubbleY, bubbleRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.save();
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -time * 50;
    ctx.strokeStyle = hexToRgba(COLORS.yellow, 0.55 + p * 0.4);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, lerp(46, radius, easeInOutCubic(p)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const pulse = 0.5 + 0.5 * Math.sin(time * 22);
    ctx.fillStyle = hexToRgba(COLORS.yellow, 0.85 + pulse * 0.15);
    setFont(ctx, 28, 900, FONT_DISPLAY);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 6;
    ctx.strokeText('!', x, y - 58 - p * 8);
    ctx.fillText('!', x, y - 58 - p * 8);
  } else {
    const p = pose.progress;
    const grow = Math.min(1, p / 0.16);
    const fade = p > 0.65 ? 1 - (p - 0.65) / 0.35 : 1;
    const blastRadius = radius * (0.55 + 0.45 * grow) + Math.sin(time * 42) * 2;

    ctx.save();
    ctx.globalAlpha = clamp(fade, 0, 1);
    drawGlow(ctx, x, y, blastRadius * 1.45, COLORS.purple, 0.36);

    ctx.translate(x, y);
    ctx.beginPath();
    const points = 28;
    for (let i = 0; i <= points; i += 1) {
      const angle = (i / points) * Math.PI * 2;
      const wobble = 0.92 + 0.08 * Math.sin(angle * 5 + time * 18);
      const r = blastRadius * wobble;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const goo = ctx.createRadialGradient(-blastRadius * 0.3, -blastRadius * 0.34, 4, 0, 0, blastRadius);
    goo.addColorStop(0, '#f6adff');
    goo.addColorStop(0.52, '#a55cff');
    goo.addColorStop(1, '#5b2cc0');
    ctx.fillStyle = goo;
    ctx.fill();
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, .34)';
    ctx.beginPath();
    ctx.ellipse(-blastRadius * 0.32, -blastRadius * 0.35, blastRadius * 0.2, blastRadius * 0.11, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Lime and pink flecks in the burst
    for (let i = 0; i < 8; i += 1) {
      const angle = i * 2.4 + time * 2;
      const dist = blastRadius * (0.5 + 0.38 * ((i * 0.37) % 1));
      ctx.fillStyle = i % 2 === 0 ? COLORS.lime : '#ff8fea';
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, 4 + (i % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawJaw(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  bottomY: number,
  teethPointDown: boolean,
  openness: number,
): void {
  const height = bottomY - topY;
  const centerY = (topY + bottomY) / 2;

  rr(ctx, x - 21, topY, 42, height, 10);
  const jawGradient = ctx.createLinearGradient(x - 21, 0, x + 21, 0);
  jawGradient.addColorStop(0, '#6fe27f');
  jawGradient.addColorStop(0.55, COLORS.green);
  jawGradient.addColorStop(1, COLORS.greenDark);
  ctx.fillStyle = jawGradient;
  ctx.fill();
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Highlight
  ctx.fillStyle = 'rgba(255, 255, 255, .22)';
  rr(ctx, x - 14, topY + 5, 6, Math.max(6, height - 14), 3);
  ctx.fill();

  // Eyes move with each jaw
  ctx.fillStyle = COLORS.yellow;
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 2.2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * 9, centerY - 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.outline;
    ctx.beginPath();
    ctx.arc(x + side * 9 + (teethPointDown ? -1 : 1), centerY - 1.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.yellow;
  }

  // Teeth
  if (height > 30) {
    const toothBaseY = teethPointDown ? bottomY - 3 : topY + 3;
    const tipY = toothBaseY + (teethPointDown ? 13 : -13);
    const inset = 6;
    const usable = 42 - inset * 2;
    const teeth = 4;
    for (let i = 0; i < teeth; i += 1) {
      const baseX = x - 21 + inset + (usable / teeth) * (i + 0.5);
      const half = usable / teeth / 2;
      ctx.beginPath();
      ctx.moveTo(baseX - half, toothBaseY);
      ctx.lineTo(baseX + half, toothBaseY);
      ctx.lineTo(baseX, tipY);
      ctx.closePath();
      ctx.fillStyle = COLORS.cream;
      ctx.fill();
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  } else if (openness > 0.8) {
    // In the open pose the jaw tips relax and show a tiny tooth nub
    const nubY = teethPointDown ? bottomY - 3 : topY + 3;
    const dir = teethPointDown ? 1 : -1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * 10 - 5, nubY);
      ctx.lineTo(x + side * 10 + 5, nubY);
      ctx.lineTo(x + side * 10, nubY + dir * 8);
      ctx.closePath();
      ctx.fillStyle = COLORS.cream;
      ctx.fill();
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }
}

export function drawChompGate(
  ctx: CanvasRenderingContext2D,
  trap: ChompGateTrap,
  pose: ChompGatePose,
  time: number,
): void {
  const cx = trap.x + trap.w / 2;
  const top = trap.y;
  const bottom = trap.y + trap.h;
  const jawLength = 18 + (1 - pose.openness) * 50;
  const warning = pose.phase === 'warn';
  const shake = warning ? Math.sin(time * 82) * 2.4 : 0;

  ctx.save();
  ctx.translate(shake, 0);
  ctx.lineJoin = 'round';

  // Dark slot behind the jaws
  fillRR(ctx, cx - 20, top + 2, 40, trap.h - 4, 12, 'rgba(10, 6, 26, .62)');

  // Open/closed status lights in the gap
  const lightColor = pose.phase === 'closed' ? COLORS.red : warning ? COLORS.yellow : COLORS.lime;
  ctx.fillStyle = hexToRgba(lightColor, 0.8);
  ctx.beginPath();
  ctx.arc(cx, top + trap.h / 2, 5 + (warning ? Math.sin(time * 24) * 1.6 : 0), 0, Math.PI * 2);
  ctx.fill();

  drawJaw(ctx, cx, top, top + jawLength, true, pose.openness);
  drawJaw(ctx, cx, bottom - jawLength, bottom, false, pose.openness);

  if (warning) {
    const bounce = Math.sin(time * 20) * 3;
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 5.5;
    setFont(ctx, 30, 900, FONT_DISPLAY);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('!', cx, top - 18 + bounce);
    ctx.fillText('!', cx, top - 18 + bounce);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Foreground: loot, player, markers, particles
// ---------------------------------------------------------------------------

function drawLoot(ctx: CanvasRenderingContext2D, s: RenderState): void {
  if (s.hasLoot) {
    return;
  }
  const { loot } = s.level;
  const d = distance(loot.x, loot.y, s.player.x, s.player.y);
  const near = d < 140;
  const bob = Math.sin(s.visualTime * (near ? 6.2 : 3.4)) * (near ? 5.5 : 4);
  const toPlayer = normalize(s.player.x - loot.x, s.player.y - loot.y);
  drawWobblet(ctx, loot.x, loot.y + bob, 1, s.visualTime, {
    lookX: toPlayer.x * 4.5,
    lookY: toPlayer.y * 3.5,
  });
}

function drawCompass(ctx: CanvasRenderingContext2D, s: RenderState): void {
  if (s.phase !== 'playing' && s.phase !== 'paused') {
    return;
  }
  const target = s.hasLoot ? s.level.exit : s.level.loot;
  const dx = target.x - s.player.x;
  const dy = target.y - s.player.y;
  const length = Math.hypot(dx, dy);
  if (length < 130) {
    return;
  }
  const ux = dx / length;
  const uy = dy / length;
  const pulse = 0.5 + 0.5 * Math.sin(s.visualTime * 6);
  const color = s.hasLoot ? COLORS.lime : COLORS.yellow;
  const cx = s.player.x + ux * (52 + pulse * 4);
  const cy = s.player.y + uy * (50 + pulse * 4);
  const angle = Math.atan2(uy, ux);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.72 + pulse * 0.28;
  ctx.fillStyle = color;
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: readonly Particle[]): void {
  ctx.save();
  for (const particle of particles) {
    const t = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.globalAlpha = Math.min(1, t * 1.8);
    ctx.fillStyle = particle.color;

    if (particle.kind === 'star') {
      const s = particle.size * (0.6 + t * 0.5);
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.life * 5);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(s * 0.25, -s * 0.25, s, 0);
      ctx.quadraticCurveTo(s * 0.25, s * 0.25, 0, s);
      ctx.quadraticCurveTo(-s * 0.25, s * 0.25, -s, 0);
      ctx.quadraticCurveTo(-s * 0.25, -s * 0.25, 0, -s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (particle.kind === 'square') {
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.life * 7);
      ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 1.5);
      ctx.restore();
    } else if (particle.kind === 'droplet') {
      ctx.beginPath();
      ctx.ellipse(particle.x, particle.y, particle.size * 1.25, particle.size * 0.8, particle.life * 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: readonly FloatingText[]): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const item of texts) {
    const alpha = clamp(item.life / (item.maxLife * 0.45), 0, 1);
    ctx.globalAlpha = alpha;
    setFont(ctx, item.size, 900, FONT_DISPLAY);
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 7;
    ctx.strokeText(item.text, item.x, item.y);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, item.x, item.y);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// HUD and screen overlays
// ---------------------------------------------------------------------------

function drawHud(ctx: CanvasRenderingContext2D, s: RenderState): void {
  ctx.save();

  // Top bar
  const bar = ctx.createLinearGradient(0, 0, 0, VIEW.hudHeight);
  bar.addColorStop(0, '#1c1242');
  bar.addColorStop(1, '#130b31');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
  ctx.fillStyle = 'rgba(255, 255, 255, .09)';
  ctx.fillRect(0, VIEW.hudHeight - 2, VIEW.width, 2);

  // Hearts
  for (let i = 0; i < PHYSICS.maxHearts; i += 1) {
    drawHeart(ctx, 46 + i * 37, 16, 29, i < s.player.hearts);
  }

  // Best score, with the pack level tag when one is set
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.muted;
  setFont(ctx, 16, 800, FONT_UI);
  ctx.fillText(s.levelTag ? `${s.levelTag} · BEST ${formatScore(s.best)}` : `BEST  ${formatScore(s.best)}`, 30, 58);

  // Timer
  const low = s.phase === 'playing' && s.timeLeft <= 10;
  const pulse = 0.5 + 0.5 * Math.sin(s.visualTime * 9);
  fillRR(
    ctx,
    570,
    11,
    140,
    50,
    25,
    '#0b0620',
    low ? hexToRgba(COLORS.red, 0.62 + pulse * 0.38) : hexToRgba(COLORS.teal, 0.42),
    low ? 3.5 : 2.5,
  );
  ctx.fillStyle = low ? COLORS.red : COLORS.cream;
  setFont(ctx, 30, 900, FONT_DISPLAY);
  ctx.textAlign = 'center';
  ctx.fillText(formatClock(s.timeLeft), 640, 38);

  // Loot status pill
  const stolen = s.hasLoot;
  fillRR(
    ctx,
    848,
    12,
    286,
    48,
    24,
    stolen ? hexToRgba(COLORS.lime, 0.14) : 'rgba(11, 6, 32, .72)',
    stolen ? hexToRgba(COLORS.lime, 0.75 + pulse * 0.25) : 'rgba(255, 255, 255, .14)',
    stolen ? 3 : 2,
  );
  drawWobblet(ctx, 876, 38, 0.36, s.visualTime, { lookX: -2, lookY: 0, shadow: false });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = stolen ? COLORS.lime : COLORS.muted;
  setFont(ctx, 16, 900, FONT_UI);
  ctx.fillText(stolen ? 'WOBBLET: STOLEN!' : 'WOBBLET: IN VAULT', 902, 37);

  // Contextual tip
  if (s.tip) {
    setFont(ctx, 17, 800, FONT_UI);
    const textWidth = ctx.measureText(s.tip).width;
    const pillWidth = Math.min(820, textWidth + 52);
    const pillX = (VIEW.width - pillWidth) / 2;
    fillRR(
      ctx,
      pillX,
      80,
      pillWidth,
      36,
      18,
      'rgba(11, 6, 32, .92)',
      'rgba(255, 255, 255, .2)',
      2,
    );
    ctx.fillStyle = COLORS.cream;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.tip, VIEW.width / 2, 99, pillWidth - 28);
  }

  ctx.restore();
}

function drawLowTimeVignette(ctx: CanvasRenderingContext2D, s: RenderState): void {
  if (s.phase !== 'playing' || s.timeLeft > 10) {
    return;
  }
  const pulse = 0.5 + 0.5 * Math.sin(s.visualTime * 9);
  const gradient = ctx.createRadialGradient(640, 390, 240, 640, 390, 760);
  gradient.addColorStop(0, 'rgba(255, 83, 100, 0)');
  gradient.addColorStop(1, hexToRgba(COLORS.red, 0.12 + pulse * 0.12));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

export function renderGame(ctx: CanvasRenderingContext2D, s: RenderState): void {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);

  const trapTime = s.phase === 'title' ? s.visualTime : s.runTime;

  ctx.save();
  if (s.shake > 0.1 && s.phase === 'playing') {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }

  drawFloor(ctx, s.level);
  drawStartPad(ctx, s);
  drawExitPad(ctx, s);
  drawLootNook(ctx, s);
  drawTrapZones(ctx, s, trapTime);
  drawTrapLabels(ctx, s.level);

  for (const wall of s.level.walls) {
    drawWall(ctx, wall);
  }

  // Trap bodies
  for (const trap of s.level.traps) {
    const pose = effectiveTrapPose(trap, trapTime, s.blocks);
    if (trap.type === 'chompGate' && pose.type === 'chompGate') {
      drawChompGate(ctx, trap, pose, trapTime);
    }
  }
  for (const trap of s.level.traps) {
    const pose = effectiveTrapPose(trap, trapTime, s.blocks);
    if (trap.type === 'geyser' && pose.type === 'geyser') {
      drawGeyser(ctx, trap, pose, trapTime);
    } else if (trap.type === 'whirlvine' && pose.type === 'whirlvine') {
      drawWhirlvine(ctx, trap, pose, trapTime);
    }
  }

  // Pushable crates sit above the floors and trap vents, so a plugged vent
  // and a jammed gate both read at a glance.
  for (const block of s.blocks) {
    const rect = {
      kind: 'crate' as const,
      x: block.x - block.size / 2,
      y: block.y - block.size / 2,
      w: block.size,
      h: block.size,
    };
    drawWall(ctx, rect);
    if (block.locked) {
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = hexToRgba(COLORS.lime, 0.85);
      ctx.lineWidth = 3;
      rr(ctx, rect.x - 5, rect.y - 5, rect.w + 10, rect.h + 10, 10);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawLoot(ctx, s);
  drawCompass(ctx, s);

  // Player
  const p = s.player;
  const moving = Math.hypot(p.vx, p.vy) > 28;
  ctx.save();
  if (p.invuln > 0 && Math.floor(p.invuln * 22) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  drawNib(ctx, p, s.visualTime, moving, s.hasLoot);
  ctx.restore();

  drawParticles(ctx, s.particles);
  drawFloatingTexts(ctx, s.floatingTexts);
  ctx.restore();

  // Full-screen feedback
  if (s.hitFlash > 0) {
    ctx.fillStyle = hexToRgba(COLORS.red, clamp(s.hitFlash, 0, 1) * 0.28);
    ctx.fillRect(84, 76, VIEW.width - 168, VIEW.height - 160);
  }
  drawLowTimeVignette(ctx, s);
  drawHud(ctx, s);
}

/** Re-exported so other renderers (for example a future store preview) can reuse it. */
export type { LevelTrap };
