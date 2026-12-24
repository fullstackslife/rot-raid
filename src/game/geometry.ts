import type { Rect, Vec2, Wall } from './types';

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function mod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function normalize(x: number, y: number): Vec2 {
  const length = Math.hypot(x, y);
  if (length < 1e-6) {
    return { x: 0, y: 0 };
  }
  return { x: x / length, y: y / length };
}

export function circleHitsRect(px: number, py: number, radius: number, rect: Rect): boolean {
  const nearestX = clamp(px, rect.x, rect.x + rect.w);
  const nearestY = clamp(py, rect.y, rect.y + rect.h);
  const dx = px - nearestX;
  const dy = py - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * True only when the circle overlaps the rect by more than a hair.
 * Movement uses this so a body resting exactly against a wall can still slide
 * along it: at exact contact (distance === radius) it is not resolved as a hit
 * on the other axis, which would snap the body to the far side of the wall.
 */
function circleOverlapsRect(px: number, py: number, radius: number, rect: Rect): boolean {
  const nearestX = clamp(px, rect.x, rect.x + rect.w);
  const nearestY = clamp(py, rect.y, rect.y + rect.h);
  const dx = px - nearestX;
  const dy = py - nearestY;
  const limit = Math.max(0, radius - 0.01);
  return dx * dx + dy * dy < limit * limit;
}

export function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): Vec2 {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSq = abx * abx + aby * aby;
  if (lengthSq < 1e-6) {
    return { x: ax, y: ay };
  }
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lengthSq, 0, 1);
  return { x: ax + abx * t, y: ay + aby * t };
}

/**
 * Moves a circular body by (dx, dy), resolving walls one axis at a time.
 * Works for any wall list, including dynamic walls such as a closed gate.
 * Large moves are split into short steps so knockback cannot skip thin walls.
 */
export function moveCircleWithWalls(
  point: Vec2,
  dx: number,
  dy: number,
  radius: number,
  walls: readonly Wall[] | readonly Rect[],
  bounds: Bounds,
): void {
  const distanceToTravel = Math.hypot(dx, dy);
  const maxStep = Math.max(1, radius * 0.5);
  const steps = Math.max(1, Math.ceil(distanceToTravel / maxStep));
  const stepX = dx / steps;
  const stepY = dy / steps;

  for (let step = 0; step < steps; step += 1) {
    moveCircleStep(point, stepX, stepY, radius, walls, bounds);
  }
}

function moveCircleStep(
  point: Vec2,
  dx: number,
  dy: number,
  radius: number,
  walls: readonly Wall[] | readonly Rect[],
  bounds: Bounds,
): void {
  if (dx !== 0) {
    point.x += dx;
    for (const wall of walls) {
      if (!circleOverlapsRect(point.x, point.y, radius, wall)) {
        continue;
      }
      if (dx > 0) {
        point.x = wall.x - radius;
      } else {
        point.x = wall.x + wall.w + radius;
      }
    }
    point.x = clamp(point.x, bounds.minX, bounds.maxX);
  }

  if (dy !== 0) {
    point.y += dy;
    for (const wall of walls) {
      if (!circleOverlapsRect(point.x, point.y, radius, wall)) {
        continue;
      }
      if (dy > 0) {
        point.y = wall.y - radius;
      } else {
        point.y = wall.y + wall.h + radius;
      }
    }
    point.y = clamp(point.y, bounds.minY, bounds.maxY);
  }
}

export function easeInOutCubic(t: number): number {
  const p = clamp(t, 0, 1);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}
