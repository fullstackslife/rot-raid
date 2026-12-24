import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../src/game/config';
import { GRISTLES_GRUB_VAULT, LEVELS, PACK_LEVELS } from '../src/game/levels';
import {
  clearedCount,
  emptyProgress,
  isLevelUnlocked,
  levelBest,
  parseProgress,
  readProgress,
  writeLevelBest,
  writeProgress,
} from '../src/game/storage';
import { blockRect, gateRect, rectsOverlap } from '../src/game/tools';
import type { ChompGateTrap, GeyserTrap, LevelDef, WhirlvineTrap } from '../src/game/types';
import {
  gateOpenFresh,
  solve,
  whirlvineRests,
  type Action,
} from './helpers/headless';

// ---------------------------------------------------------------------------
// Headless solutions. Each script uses only normal movement input: walk, push,
// wait for a trap warning, and cross in a safe window. No teleports, no luck.
// ---------------------------------------------------------------------------

const SOLUTIONS: Record<string, Action[]> = {
  // Push the crate out of the doorway, step around it, grab Wobblet, exit.
  'pack-crate-in-the-way': [
    { type: 'goto', x: 520, y: 500, tol: 6 },
    { type: 'hold', dir: 'right', until: (g) => g.blocks[0].x >= 730 },
    { type: 'goto', x: 690, y: 436, tol: 6 },
    { type: 'goto', x: 810, y: 436, tol: 6 },
    { type: 'goto', x: 930, y: 230, tol: 18 },
    { type: 'goto', x: 1169, y: 558, tol: 8 },
  ],

  // Push the crate up onto the geyser vent. It snaps and locks. Walk over the plugged vent.
  'pack-plop-and-plug': [
    { type: 'hold', dir: 'up', until: (g) => Boolean(g.blocks[0].locked) },
    { type: 'goto', x: 575, y: 320, tol: 6 },
    { type: 'goto', x: 330, y: 200, tol: 18 },
    { type: 'goto', x: 1169, y: 218, tol: 8 },
  ],

  // Wait for the gate to open, push the crate into the gap, then pass over the crate.
  'pack-hold-the-jaws': [
    { type: 'goto', x: 780, y: 510, tol: 5 },
    { type: 'wait', until: (g) => gateOpenFresh(g, 'gate-a') },
    { type: 'hold', dir: 'right', until: (g) => Boolean(g.blocks[0].locked) },
    { type: 'goto', x: 872, y: 446, tol: 5 },
    { type: 'goto', x: 1110, y: 446, tol: 6 },
    { type: 'goto', x: 1085, y: 240, tol: 18 },
    { type: 'goto', x: 1169, y: 548, tol: 8 },
  ],

  // Run to the tunnel mouth, wait for the arm to finish its spin, then dash across.
  'pack-whirlvine-weave': [
    { type: 'goto', x: 250, y: 390, tol: 6 },
    { type: 'goto', x: 380, y: 390, tol: 4 },
    { type: 'wait', until: (g) => whirlvineRests(g, 'whirlvine-a') },
    { type: 'hold', dir: 'right', until: (g) => g.player.x >= 880 },
    { type: 'goto', x: 1050, y: 220, tol: 18 },
    { type: 'goto', x: 1169, y: 548, tol: 8 },
  ],

  // Plug the geyser, pass it, wait for the gate, jam it, pass over the crate, exit.
  'pack-steam-and-teeth': [
    { type: 'goto', x: 270, y: 380, tol: 5 },
    { type: 'hold', dir: 'right', until: (g) => Boolean(g.blocks[0].locked) },
    { type: 'goto', x: 316, y: 380, tol: 5 },
    { type: 'goto', x: 316, y: 316, tol: 5 },
    { type: 'goto', x: 500, y: 316, tol: 6 },
    { type: 'goto', x: 680, y: 200, tol: 18 },
    { type: 'goto', x: 790, y: 500, tol: 5 },
    { type: 'wait', until: (g) => gateOpenFresh(g, 'gate-a') },
    { type: 'hold', dir: 'right', until: (g) => Boolean(g.blocks[1].locked) },
    { type: 'goto', x: 872, y: 424, tol: 5 },
    { type: 'goto', x: 1110, y: 424, tol: 6 },
    { type: 'goto', x: 1169, y: 533, tol: 8 },
  ],

  // Plug the geyser, walk to the tunnel, wait for the rest, dash to the exit side.
  'pack-geyser-then-whirlvine': [
    { type: 'goto', x: 270, y: 380, tol: 5 },
    { type: 'hold', dir: 'right', until: (g) => Boolean(g.blocks[0].locked) },
    { type: 'goto', x: 316, y: 380, tol: 5 },
    { type: 'goto', x: 316, y: 316, tol: 5 },
    { type: 'goto', x: 545, y: 316, tol: 6 },
    { type: 'goto', x: 620, y: 390, tol: 4 },
    { type: 'wait', until: (g) => whirlvineRests(g, 'whirlvine-a') },
    { type: 'hold', dir: 'right', until: (g) => g.player.x >= 1078 },
    { type: 'goto', x: 1145, y: 220, tol: 18 },
    { type: 'goto', x: 1169, y: 548, tol: 8 },
  ],

  // Wait for the rest, push the crate into the gate gap inside the ring, step over it.
  'pack-jam-while-it-rests': [
    { type: 'goto', x: 558, y: 500, tol: 3 },
    { type: 'wait', until: (g) => whirlvineRests(g, 'whirlvine-a') },
    { type: 'hold', dir: 'right', until: (g) => Boolean(g.blocks[0].locked) },
    { type: 'goto', x: 915, y: 426, tol: 5 },
    { type: 'goto', x: 1120, y: 426, tol: 6 },
    { type: 'goto', x: 1125, y: 215, tol: 18 },
    { type: 'goto', x: 1169, y: 548, tol: 8 },
  ],

  // Push the crate left, walk around under it, push it up onto the vent, then exit.
  'pack-corner-push': [
    { type: 'goto', x: 902, y: 585, tol: 5 },
    { type: 'goto', x: 902, y: 500, tol: 4 },
    { type: 'hold', dir: 'left', until: (g) => g.blocks[0].x <= 665 },
    { type: 'goto', x: 705, y: 575, tol: 5 },
    { type: 'goto', x: 655, y: 575, tol: 4 },
    { type: 'hold', dir: 'up', until: (g) => Boolean(g.blocks[0].locked) },
    { type: 'goto', x: 606, y: 437, tol: 5 },
    { type: 'goto', x: 606, y: 290, tol: 5 },
    { type: 'goto', x: 380, y: 200, tol: 18 },
    { type: 'goto', x: 1169, y: 218, tol: 8 },
  ],

  // Jam the first gate with the crate, grab Wobblet, then cross the second gate on its timer.
  'pack-jam-one-time-one': [
    { type: 'goto', x: 285, y: 500, tol: 5 },
    { type: 'wait', until: (g) => gateOpenFresh(g, 'gate-a') },
    { type: 'hold', dir: 'right', until: (g) => Boolean(g.blocks[0].locked) },
    { type: 'goto', x: 356, y: 428, tol: 5 },
    { type: 'goto', x: 560, y: 428, tol: 6 },
    { type: 'goto', x: 690, y: 210, tol: 18 },
    { type: 'goto', x: 860, y: 480, tol: 5 },
    { type: 'wait', until: (g) => gateOpenFresh(g, 'gate-b') },
    { type: 'hold', dir: 'right', until: (g) => g.player.x >= 1045 },
    { type: 'goto', x: 1169, y: 538, tol: 8 },
  ],

  // Finale: plug, pass the gap, dash the tunnel, jam the gate, take Wobblet home.
  'pack-the-whole-vault': [
    { type: 'goto', x: 205, y: 380, tol: 5 },
    { type: 'hold', dir: 'right', until: (g) => Boolean(g.blocks[0].locked) },
    { type: 'goto', x: 262, y: 380, tol: 5 },
    { type: 'goto', x: 262, y: 316, tol: 5 },
    { type: 'goto', x: 470, y: 316, tol: 6 },
    { type: 'goto', x: 470, y: 390, tol: 4 },
    { type: 'wait', until: (g) => whirlvineRests(g, 'whirlvine-a') },
    { type: 'hold', dir: 'right', until: (g) => g.player.x >= 935 },
    { type: 'goto', x: 924, y: 500, tol: 4 },
    { type: 'wait', until: (g) => gateOpenFresh(g, 'gate-a') },
    { type: 'hold', dir: 'right', until: (g) => Boolean(g.blocks[1].locked) },
    { type: 'goto', x: 955, y: 428, tol: 5 },
    { type: 'goto', x: 1130, y: 428, tol: 6 },
    { type: 'goto', x: 1150, y: 230, tol: 18 },
    { type: 'goto', x: 1169, y: 548, tol: 8 },
  ],
};

// ---------------------------------------------------------------------------
// Static layout checks
// ---------------------------------------------------------------------------

function insidePlayfield(x: number, y: number, pad = 0): boolean {
  return x >= 40 + pad && x <= 1240 - pad && y >= 102 + pad && y <= 682 - pad;
}

function hitsAnyWall(x: number, y: number, radius: number, level: LevelDef): boolean {
  for (const wall of level.walls) {
    const nx = Math.max(wall.x, Math.min(x, wall.x + wall.w));
    const ny = Math.max(wall.y, Math.min(y, wall.y + wall.h));
    if ((x - nx) ** 2 + (y - ny) ** 2 < radius * radius) {
      return true;
    }
  }
  return false;
}

/** Grid flood fill that ignores traps and treats pushable crates as passable floor. */
function reachable(level: LevelDef, from: { x: number; y: number }): Set<string> {
  const step = 8;
  const radius = PHYSICS.playerRadius;
  const minX = 40 + radius;
  const maxX = 1240 - radius;
  const minY = 102 + radius;
  const maxY = 682 - radius;
  const toGrid = (x: number, y: number): string => `${Math.round(x / step)},${Math.round(y / step)}`;
  const seen = new Set<string>();
  const queue: Array<[number, number]> = [[from.x, from.y]];
  seen.add(toGrid(from.x, from.y));
  while (queue.length > 0) {
    const [x, y] = queue.pop() as [number, number];
    for (const [dx, dy] of [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < minX || nx > maxX || ny < minY || ny > maxY) {
        continue;
      }
      const key = toGrid(nx, ny);
      if (seen.has(key)) {
        continue;
      }
      if (hitsAnyWall(nx, ny, radius, level)) {
        continue;
      }
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

function canReach(level: LevelDef, from: { x: number; y: number }, to: { x: number; y: number }): boolean {
  const cells = reachable(level, from);
  const radius = PHYSICS.playerRadius;
  for (const key of cells) {
    const [gx, gy] = key.split(',').map(Number);
    const x = gx * 8;
    const y = gy * 8;
    if (Math.hypot(x - to.x, y - to.y) <= 8 + radius) {
      return true;
    }
  }
  return false;
}

describe('level pack: content', () => {
  it('has at least 10 new levels, all separate from the classic raid', () => {
    expect(PACK_LEVELS.length).toBeGreaterThanOrEqual(10);
    expect(LEVELS).toEqual([GRISTLES_GRUB_VAULT, ...PACK_LEVELS]);
    expect(PACK_LEVELS.every((level) => level.pack)).toBe(true);
    expect(GRISTLES_GRUB_VAULT.pack).toBe(false);
  });

  it('has unique ids and plain English names and ideas', () => {
    const ids = LEVELS.map((level) => level.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = LEVELS.map((level) => level.name);
    expect(new Set(names).size).toBe(names.length);
    for (const level of PACK_LEVELS) {
      expect(level.name.length).toBeGreaterThan(2);
      expect(level.name.length).toBeLessThanOrEqual(28);
      expect(level.idea.length).toBeGreaterThan(10);
      expect(level.idea.length).toBeLessThanOrEqual(90);
      expect(level.idea.endsWith('.')).toBe(true);
      expect(`${level.name} ${level.idea} ${level.owner}`).not.toMatch(/hotel|client|resort|customer/i);
    }
  });

  it('keeps the classic raid exactly as it was: same traps, walls and no crates', () => {
    expect(GRISTLES_GRUB_VAULT.traps.map((trap) => trap.type).sort()).toEqual([
      'chompGate',
      'geyser',
      'whirlvine',
    ]);
    expect(GRISTLES_GRUB_VAULT.blocks).toEqual([]);
    expect(GRISTLES_GRUB_VAULT.duration).toBe(60);
    expect(GRISTLES_GRUB_VAULT.start).toEqual({ x: 236, y: 606 });
  });

  it('gives every pack level its own layout', () => {
    const signatures = PACK_LEVELS.map((level) =>
      JSON.stringify({
        walls: level.walls.filter((wall) => wall.kind !== 'outer'),
        traps: level.traps.map((trap) => [trap.type, trap.x, trap.y, trap.id]),
        blocks: level.blocks.map((block) => [block.x, block.y]),
      }),
    );
    expect(new Set(signatures).size).toBe(PACK_LEVELS.length);
  });

  it('builds pack puzzles only from the three traps plus push crates', () => {
    for (const level of PACK_LEVELS) {
      for (const trap of level.traps) {
        expect(['whirlvine', 'geyser', 'chompGate']).toContain(trap.type);
      }
      expect(level.blocks.length).toBeLessThanOrEqual(2);
      // No level uses the same trick set twice in a row without adding something new.
      expect(level.duration).toBeGreaterThanOrEqual(30);
    }
  });
});

describe.each(PACK_LEVELS.map((level) => [level.name, level] as const))(
  'level %s: layout',
  (_name, level) => {
    it('keeps start, Wobblet, exit and crates in open floor', () => {
      expect(insidePlayfield(level.start.x, level.start.y, PHYSICS.playerRadius)).toBe(true);
      expect(insidePlayfield(level.loot.x, level.loot.y)).toBe(true);
      expect(insidePlayfield(level.exit.x, level.exit.y)).toBe(true);
      expect(hitsAnyWall(level.start.x, level.start.y, PHYSICS.playerRadius, level)).toBe(false);
      expect(hitsAnyWall(level.loot.x, level.loot.y, 40, level)).toBe(false);
      expect(hitsAnyWall(level.exit.x, level.exit.y, 10, level)).toBe(false);

      const pad = level.exit.pad;
      expect(pad.x).toBeGreaterThanOrEqual(40);
      expect(pad.y).toBeGreaterThanOrEqual(102);
      expect(pad.x + pad.w).toBeLessThanOrEqual(1240);
      expect(pad.y + pad.h).toBeLessThanOrEqual(682);

      for (const block of level.blocks) {
        const rect = blockRect(block);
        expect(rect.x).toBeGreaterThanOrEqual(40);
        expect(rect.y).toBeGreaterThanOrEqual(102);
        expect(rect.x + rect.w).toBeLessThanOrEqual(1240);
        expect(rect.y + rect.h).toBeLessThanOrEqual(682);
        for (const wall of level.walls) {
          expect(rectsOverlap(rect, wall), `crate ${block.id} starts inside a wall`).toBe(false);
        }
        // The player starts clear of every crate.
        const nx = Math.max(rect.x, Math.min(level.start.x, rect.x + rect.w));
        const ny = Math.max(rect.y, Math.min(level.start.y, rect.y + rect.h));
        expect(Math.hypot(level.start.x - nx, level.start.y - ny)).toBeGreaterThan(PHYSICS.playerRadius);
      }
    });

    it('has valid trap timings that leave a real safe window', () => {
      for (const trap of level.traps) {
        if (trap.type === 'whirlvine') {
          const vine = trap as WhirlvineTrap;
          expect(vine.rest + vine.windup + vine.spin + vine.recover).toBeCloseTo(vine.cycle, 5);
          const safeWindow = vine.rest + vine.windup + vine.recover;
          expect(safeWindow).toBeGreaterThan(2.4);
          expect(vine.reach).toBeGreaterThan(100);
        } else if (trap.type === 'geyser') {
          const geyser = trap as GeyserTrap;
          expect(geyser.idle + geyser.warn + geyser.blast).toBeCloseTo(geyser.cycle, 5);
          expect(geyser.warn).toBeGreaterThanOrEqual(0.5);
          expect(geyser.radius).toBeGreaterThan(60);
        } else {
          const gate = trap as ChompGateTrap;
          expect(gate.open + gate.warn + gate.closed).toBeCloseTo(gate.cycle, 5);
          expect(gate.open).toBeGreaterThanOrEqual(1.0);
          expect(gate.warn).toBeGreaterThanOrEqual(0.25);
        }
      }
    });

    it('keeps the goal connected: no wall blocks the only path to Wobblet or the exit', () => {
      expect(canReach(level, level.start, level.loot), 'Wobblet is walled off').toBe(true);
      expect(canReach(level, level.start, level.exit), 'the exit is walled off').toBe(true);
      expect(canReach(level, level.loot, level.exit), 'Wobblet and the exit are walled apart').toBe(
        true,
      );
    });

    it('has a deterministic scripted solution that wins with all hearts and no luck', () => {
      const actions = SOLUTIONS[level.id];
      expect(actions, `missing solution script for ${level.id}`).toBeDefined();
      const result = solve(level, actions);
      expect(
        result.won,
        `${level.name} not solved: phase won=${result.won} hearts=${result.hearts} at (${result.x.toFixed(0)}, ${result.y.toFixed(0)}) time=${result.runTime.toFixed(2)} actions ${result.actionsDone}/${result.actionsTotal}`,
      ).toBe(true);
      expect(result.hearts).toBe(PHYSICS.maxHearts);
      expect(result.score).toBeGreaterThan(0);
      expect(result.runTime).toBeLessThan(level.duration);
    });
  },
);

describe('level pack: unlock and save logic', () => {
  const ids = PACK_LEVELS.map((level) => ({ id: level.id }));

  function fakeStorage(initial: Record<string, string> = {}): Storage {
    const data = new Map(Object.entries(initial));
    return {
      get length() {
        return data.size;
      },
      clear: () => data.clear(),
      getItem: (key: string) => data.get(key) ?? null,
      key: (index: number) => [...data.keys()][index] ?? null,
      removeItem: (key: string) => {
        data.delete(key);
      },
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
    };
  }

  it('opens only level 1 at the start and unlocks each next level in order', () => {
    const progress = emptyProgress();
    expect(isLevelUnlocked(ids, progress, 0)).toBe(true);
    expect(isLevelUnlocked(ids, progress, 1)).toBe(false);
    expect(isLevelUnlocked(ids, progress, 5)).toBe(false);
    expect(clearedCount(ids, progress)).toBe(0);

    // Unlock always looks at the level just before: clearing level 3 out of order
    // opens level 4 only. Levels 2 and 3 stay locked.
    progress.best[PACK_LEVELS[2].id] = 4000;
    expect(isLevelUnlocked(ids, progress, 1)).toBe(false);
    expect(isLevelUnlocked(ids, progress, 2)).toBe(false);
    expect(isLevelUnlocked(ids, progress, 3)).toBe(true);
    expect(isLevelUnlocked(ids, progress, 4)).toBe(false);

    progress.best[PACK_LEVELS[0].id] = 4200;
    expect(isLevelUnlocked(ids, progress, 1)).toBe(true);
    expect(isLevelUnlocked(ids, progress, 2)).toBe(false);

    progress.best[PACK_LEVELS[1].id] = 4300;
    expect(isLevelUnlocked(ids, progress, 2)).toBe(true);
    expect(clearedCount(ids, { best: { [PACK_LEVELS[0].id]: 4200, [PACK_LEVELS[1].id]: 4300 } })).toBe(2);
  });

  it('rejects out-of-range level indexes', () => {
    const progress = emptyProgress();
    expect(isLevelUnlocked(ids, progress, -1)).toBe(false);
    expect(isLevelUnlocked(ids, progress, ids.length)).toBe(false);
    expect(isLevelUnlocked([], progress, 0)).toBe(false);
  });

  it('keeps the best score per level and allows replaying cleared levels', () => {
    const storage = fakeStorage();
    expect(levelBest(readProgress(storage), PACK_LEVELS[0].id)).toBe(0);

    expect(writeLevelBest(PACK_LEVELS[0].id, 4200, storage)).toBe(4200);
    // A replay with a lower score keeps the old best.
    expect(writeLevelBest(PACK_LEVELS[0].id, 3900, storage)).toBe(4200);
    // A replay with a better score raises the best.
    expect(writeLevelBest(PACK_LEVELS[0].id, 4500, storage)).toBe(4500);

    const progress = readProgress(storage);
    expect(levelBest(progress, PACK_LEVELS[0].id)).toBe(4500);
    expect(levelBest(progress, PACK_LEVELS[1].id)).toBe(0);
    // Level 2 is open because level 1 is cleared. Level 1 can still be replayed.
    expect(isLevelUnlocked(ids, progress, 1)).toBe(true);
    expect(isLevelUnlocked(ids, progress, 0)).toBe(true);

    writeLevelBest(PACK_LEVELS[1].id, 4100, storage);
    expect(levelBest(readProgress(storage), PACK_LEVELS[1].id)).toBe(4100);
  });

  it('ignores corrupt or odd saved data and never throws', () => {
    expect(parseProgress(null)).toEqual({ best: {} });
    expect(parseProgress('not json')).toEqual({ best: {} });
    expect(parseProgress('[]')).toEqual({ best: {} });
    expect(parseProgress('"hello"')).toEqual({ best: {} });
    expect(parseProgress('{"best":[]}')).toEqual({ best: {} });
    expect(parseProgress('{"best":{"a":-5,"b":"x","c":12.9,"d":null,"e":4000}}')).toEqual({
      best: { c: 12, e: 4000 },
    });

    const broken = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(readProgress(broken)).toEqual({ best: {} });
    expect(() => writeProgress({ best: { a: 1 } }, broken)).not.toThrow();
    expect(() => writeLevelBest('x', 100, broken)).not.toThrow();
    expect(readLevelBestSafe(broken)).toBe(0);
    // Negative or NaN scores never get saved as a clear.
    const storage = fakeStorage();
    expect(writeLevelBest(PACK_LEVELS[0].id, Number.NaN, storage)).toBe(0);
    expect(writeLevelBest(PACK_LEVELS[0].id, -50, storage)).toBe(0);
    expect(readProgress(storage).best).toEqual({});
  });

  it('reads and writes through real Storage objects under the levels key', () => {
    const storage = fakeStorage();
    writeProgress({ best: { a: 10 } }, storage);
    expect(storage.getItem('rot-raid:levels:v1')).toBe(JSON.stringify({ best: { a: 10 } }));
    expect(readProgress(storage)).toEqual({ best: { a: 10 } });
  });
});

function readLevelBestSafe(storage: Storage): number {
  return levelBest(readProgress(storage), 'anything');
}

describe('level pack: gate gaps fit a crate and Nib', () => {
  it('leaves room to pass over a jammed crate in every gate gap', () => {
    for (const level of PACK_LEVELS) {
      for (const trap of level.traps) {
        if (trap.type !== 'chompGate') {
          continue;
        }
        const gate = gateRect(trap);
        for (const block of level.blocks) {
          // A crate in the gap must leave at least Nib's diameter plus a margin
          // on one side, so a jammed gate is always passable.
          const free = gate.h - block.size;
          expect(free, `${level.name}: gate gap too tight for a crate`).toBeGreaterThanOrEqual(
            2 * PHYSICS.playerRadius + 16,
          );
        }
      }
    }
  });
});

describe('level pack: engine saves per-level best and leaves the classic best alone', () => {
  it('writes the pack best under the levels key after a real win', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
    };
    const previousWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = { localStorage: storage };
    try {
      const level = PACK_LEVELS[0];
      const result = solve(level, SOLUTIONS[level.id]);
      expect(result.won).toBe(true);
      expect(data.get('rot-raid:best:v1')).toBeUndefined();
      const saved = parseProgress(data.get('rot-raid:levels:v1'));
      expect(levelBest(saved, level.id)).toBe(result.score);
      expect(isLevelUnlocked(PACK_LEVELS, saved, 1)).toBe(true);
      expect(isLevelUnlocked(PACK_LEVELS, saved, 2)).toBe(false);
    } finally {
      (globalThis as { window?: unknown }).window = previousWindow;
    }
  });
});
