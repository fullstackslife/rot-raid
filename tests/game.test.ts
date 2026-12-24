import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/game/config';
import {
  circleHitsRect,
  closestPointOnSegment,
  easeInOutCubic,
  mod,
  moveCircleWithWalls,
  normalize,
  type Bounds,
} from '../src/game/geometry';
import { ACTIVE_LEVEL, GRISTLES_GRUB_VAULT } from '../src/game/levels';
import { formatClock, formatScore, isNewBest, scoreEscape } from '../src/game/scoring';
import { parseBest } from '../src/game/storage';
import { chompGatePose, geyserPose, trapPose, whirlvinePose } from '../src/game/traps';
import type { ChompGateTrap, GeyserTrap, WhirlvineTrap } from '../src/game/types';

const whirlvine = ACTIVE_LEVEL.traps.find(
  (trap): trap is WhirlvineTrap => trap.type === 'whirlvine',
)!;
const geyser = ACTIVE_LEVEL.traps.find((trap): trap is GeyserTrap => trap.type === 'geyser')!;
const gate = ACTIVE_LEVEL.traps.find(
  (trap): trap is ChompGateTrap => trap.type === 'chompGate',
)!;

describe('10-day slice content', () => {
  it('uses one base with exactly three distinct traps, one steal and one escape', () => {
    expect(ACTIVE_LEVEL).toBe(GRISTLES_GRUB_VAULT);
    expect(ACTIVE_LEVEL.traps).toHaveLength(3);
    expect(ACTIVE_LEVEL.traps.map((trap) => trap.type).sort()).toEqual([
      'chompGate',
      'geyser',
      'whirlvine',
    ]);
    expect(new Set(ACTIVE_LEVEL.traps.map((trap) => trap.id)).size).toBe(3);
    expect(ACTIVE_LEVEL.loot.characterId).toBe('wobblet');
    expect(ACTIVE_LEVEL.exit.pad.w).toBeGreaterThan(0);
    expect(ACTIVE_LEVEL.duration).toBe(60);
  });

  it('has trap cycles whose phase durations add up', () => {
    expect(whirlvine.rest + whirlvine.windup + whirlvine.spin + whirlvine.recover).toBeCloseTo(
      whirlvine.cycle,
      6,
    );
    expect(geyser.idle + geyser.warn + geyser.blast).toBeCloseTo(geyser.cycle, 6);
    expect(gate.open + gate.warn + gate.closed).toBeCloseTo(gate.cycle, 6);
  });

  it('places the start, loot and exit in open space', () => {
    const radius = PHYSICS.playerRadius;
    expect(
      ACTIVE_LEVEL.walls.some((wall) =>
        circleHitsRect(ACTIVE_LEVEL.start.x, ACTIVE_LEVEL.start.y, radius, wall),
      ),
    ).toBe(false);
    expect(
      ACTIVE_LEVEL.walls.some((wall) =>
        circleHitsRect(ACTIVE_LEVEL.loot.x, ACTIVE_LEVEL.loot.y, 24, wall),
      ),
    ).toBe(false);
    expect(
      ACTIVE_LEVEL.walls.some((wall) =>
        circleHitsRect(ACTIVE_LEVEL.exit.x, ACTIVE_LEVEL.exit.y, radius, wall),
      ),
    ).toBe(false);
    expect(ACTIVE_LEVEL.exit.x).toBeGreaterThan(1110);
    expect(ACTIVE_LEVEL.loot.x).toBeGreaterThan(900);
    expect(ACTIVE_LEVEL.loot.y).toBeLessThan(ACTIVE_LEVEL.start.y);
  });
});

describe('escape scoring', () => {
  it('adds loot, escape, time and heart bonuses', () => {
    expect(scoreEscape(12.2, 2)).toEqual({
      loot: 1000,
      escape: 2000,
      time: 780,
      hearts: 500,
      total: 4280,
    });
  });

  it('never pays negative time or hearts', () => {
    expect(scoreEscape(-5, 0)).toEqual({
      loot: 1000,
      escape: 2000,
      time: 0,
      hearts: 0,
      total: 3000,
    });
  });

  it('pays the maximum for a full-clock, full-health escape', () => {
    expect(scoreEscape(60, 3).total).toBe(7350);
  });

  it('only reports a new best for a strictly higher score', () => {
    expect(isNewBest(4280, 4279)).toBe(true);
    expect(isNewBest(4280, 4280)).toBe(false);
    expect(isNewBest(0, 0)).toBe(false);
  });

  it('formats clocks and scores for the HUD', () => {
    expect(formatClock(60)).toBe('1:00');
    expect(formatClock(59)).toBe('0:59');
    expect(formatClock(0.2)).toBe('0:01');
    expect(formatClock(0)).toBe('0:00');
    expect(formatScore(4280)).toBe('4,280');
    expect(formatScore(-10)).toBe('0');
  });
});

describe('trap timing', () => {
  it('whirlvine rests, winds up, spins one full turn, then recovers', () => {
    const rest = whirlvinePose(whirlvine, 0);
    expect(rest.phase).toBe('rest');
    expect(rest.angle).toBeCloseTo(whirlvine.restAngle, 6);

    expect(whirlvinePose(whirlvine, whirlvine.rest + 0.05).phase).toBe('windup');

    const spinStart = whirlvine.rest + whirlvine.windup;
    const mid = whirlvinePose(whirlvine, spinStart + whirlvine.spin / 2);
    expect(mid.phase).toBe('spinning');
    expect(mid.angle).toBeCloseTo(whirlvine.restAngle + Math.PI, 5);

    const end = whirlvinePose(whirlvine, spinStart + whirlvine.spin - 0.001);
    expect(end.angle).toBeCloseTo(whirlvine.restAngle + Math.PI * 2, 3);

    expect(whirlvinePose(whirlvine, spinStart + whirlvine.spin + 0.05).phase).toBe('recover');
    expect(whirlvinePose(whirlvine, whirlvine.cycle + 0.01).phase).toBe('rest');
  });

  it('geyser idles, warns, then blasts', () => {
    // startAt shifts the cycle; at time 0 the geyser is still idle.
    expect(geyserPose(geyser, 0).phase).toBe('idle');
    expect(geyserPose(geyser, geyser.idle - geyser.startAt + 0.01).phase).toBe('warn');
    expect(
      geyserPose(geyser, geyser.idle + geyser.warn - geyser.startAt + 0.01).phase,
    ).toBe('blast');
    expect(geyserPose(geyser, geyser.cycle - geyser.startAt + 0.01).phase).toBe('idle');
  });

  it('chomp gate opens, warns with partial jaws, then closes hard', () => {
    // startAt=2.0 puts the gate in its closed phase at the start of a run.
    expect(chompGatePose(gate, 0).phase).toBe('closed');
    expect(chompGatePose(gate, 0).openness).toBe(0);

    const timeForPhase = (phaseTime: number): number => gate.cycle - gate.startAt + phaseTime;
    const open = chompGatePose(gate, timeForPhase(0.1));
    expect(open.phase).toBe('open');
    expect(open.openness).toBe(1);

    const warn = chompGatePose(gate, timeForPhase(gate.open + gate.warn / 2));
    expect(warn.phase).toBe('warn');
    expect(warn.openness).toBeCloseTo(0.725, 6);

    const closed = chompGatePose(gate, timeForPhase(gate.open + gate.warn + 0.1));
    expect(closed.phase).toBe('closed');
    expect(closed.openness).toBe(0);
  });

  it('trapPose returns the matching pose for every trap type', () => {
    expect(trapPose(whirlvine, 0).type).toBe('whirlvine');
    expect(trapPose(geyser, 0).type).toBe('geyser');
    expect(trapPose(gate, 0).type).toBe('chompGate');
  });
});

describe('movement geometry', () => {
  const bounds: Bounds = { minX: 18, maxX: 1262, minY: 18, maxY: 702 };

  it('detects circle vs rectangle hits', () => {
    const wall = { x: 100, y: 100, w: 40, h: 40 };
    expect(circleHitsRect(120, 120, 10, wall)).toBe(true);
    expect(circleHitsRect(85, 120, 10, wall)).toBe(false);
    expect(circleHitsRect(88, 120, 10, wall)).toBe(false);
    expect(circleHitsRect(91, 120, 10, wall)).toBe(true);
    expect(circleHitsRect(120, 150, 10, wall)).toBe(true);
  });

  it('finds the closest point on a segment, including clamped ends', () => {
    expect(closestPointOnSegment(5, 5, 0, 0, 10, 0)).toEqual({ x: 5, y: 0 });
    expect(closestPointOnSegment(20, 5, 0, 0, 10, 0)).toEqual({ x: 10, y: 0 });
    expect(closestPointOnSegment(-5, 5, 0, 0, 10, 0)).toEqual({ x: 0, y: 0 });
  });

  it('stops a moving body at walls on both axes', () => {
    const wallBounds: Bounds = { minX: 0, maxX: 1000, minY: 0, maxY: 1000 };

    const point = { x: 60, y: 100 };
    moveCircleWithWalls(point, -100, 0, 10, [{ x: 0, y: 0, w: 50, h: 200 }], wallBounds);
    expect(point.x).toBe(60);

    const pointB = { x: 80, y: 100 };
    moveCircleWithWalls(pointB, 100, 0, 10, [{ x: 120, y: 0, w: 20, h: 200 }], wallBounds);
    expect(pointB.x).toBe(110);

    const pointC = { x: 100, y: 80 };
    moveCircleWithWalls(pointC, 0, 100, 10, [{ x: 0, y: 120, w: 200, h: 20 }], wallBounds);
    expect(pointC.y).toBe(110);
  });

  it('slides along a wall the body is resting against instead of snapping to its far side', () => {
    const wallBounds: Bounds = { minX: 18, maxX: 1262, minY: 18, maxY: 702 };
    const crate = { x: 334, y: 558, w: 76, h: 76 };

    // Resting exactly on the left face of the crate, then moving down and right.
    const sliding = { x: crate.x - 10, y: 600 };
    moveCircleWithWalls(sliding, 2, 8, 10, [crate], wallBounds);
    expect(sliding.x).toBeCloseTo(crate.x - 10, 6);
    expect(sliding.y).toBeGreaterThan(600);
    expect(sliding.y).toBeLessThan(620);

    // Resting on the bottom outer wall, then sliding right along it.
    const bottomWall = { x: 20, y: 682, w: 1240, h: 22 };
    const floorSlide = { x: 236, y: 664 };
    moveCircleWithWalls(floorSlide, 60, 0, 18, [bottomWall], wallBounds);
    expect(floorSlide.x).toBeCloseTo(296, 6);
    expect(floorSlide.y).toBe(664);

    // Moving straight into a wall still stops at its face.
    const pushing = { x: crate.x - 18, y: 600 };
    moveCircleWithWalls(pushing, 40, 0, 18, [crate], wallBounds);
    expect(pushing.x).toBeCloseTo(crate.x - 18, 6);
  });

  it('clamps movement to arena bounds', () => {
    const point = { x: 50, y: 50 };
    moveCircleWithWalls(point, -500, -500, 18, [], bounds);
    expect(point).toEqual({ x: 18, y: 18 });
  });

  it('handles helper math edge cases', () => {
    expect(normalize(0, 0)).toEqual({ x: 0, y: 0 });
    expect(normalize(3, 4)).toEqual({ x: 0.6, y: 0.8 });
    expect(mod(-1, 3)).toBe(2);
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });
});

describe('local storage parsing', () => {
  it('reads only non-negative integers and survives bad values', () => {
    expect(parseBest('4280')).toBe(4280);
    expect(parseBest('4280.9')).toBe(4280);
    expect(parseBest('0')).toBe(0);
    expect(parseBest('-50')).toBe(0);
    expect(parseBest('not a score')).toBe(0);
    expect(parseBest(null)).toBe(0);
    expect(parseBest(undefined)).toBe(0);
  });
});
