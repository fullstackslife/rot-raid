import { RUN } from './config';
import type { LevelDef, LevelTrap, Rect, Wall } from './types';

/**
 * One-base vertical slice: "Gristle's Grub Vault".
 *
 * To add a level, add another LevelDef with its own walls, traps, loot and exit.
 * The engine reads all geometry and timings from this definition.
 */

const outerWalls: Wall[] = [
  { kind: 'outer', x: 20, y: 82, w: 1240, h: 20 },
  { kind: 'outer', x: 20, y: 682, w: 1240, h: 22 },
  { kind: 'outer', x: 20, y: 82, w: 20, h: 622 },
  { kind: 'outer', x: 1240, y: 82, w: 22, h: 622 },
];

// Partition that separates the exit nook from the main hall.
// The gap is y=430..570 and holds the Chomp Gate.
const exitPartition: Wall[] = [
  { kind: 'wall', x: 1086, y: 102, w: 24, h: 328 },
  { kind: 'wall', x: 1086, y: 570, w: 24, h: 112 },
];

// Wobblet's nook in the top-right. The gap is x=894..976 at the bottom.
const lootNookWalls: Wall[] = [
  { kind: 'wall', x: 812, y: 102, w: 18, h: 198 },
  { kind: 'wall', x: 1044, y: 102, w: 18, h: 198 },
  { kind: 'wall', x: 812, y: 284, w: 82, h: 20 },
  { kind: 'wall', x: 976, y: 284, w: 86, h: 20 },
];

// Decorative collision pieces. They add cover and make the pantry feel lived in.
const setDressing: Wall[] = [
  { kind: 'shelf', x: 64, y: 106, w: 220, h: 30 },
  { kind: 'shelf', x: 650, y: 106, w: 150, h: 30 },
  { kind: 'crate', x: 334, y: 558, w: 76, h: 76 },
  { kind: 'crate', x: 748, y: 354, w: 52, h: 52 },
];

const traps: LevelTrap[] = [
  {
    id: 'whirlvine',
    type: 'whirlvine',
    label: 'Whirlvine',
    x: 470,
    y: 226,
    reach: 150,
    cycle: 3.6,
    rest: 0.9,
    windup: 0.5,
    spin: 1.8,
    recover: 0.4,
    restAngle: Math.PI,
  },
  {
    id: 'glorp-geyser',
    type: 'geyser',
    label: 'Gloop Geyser',
    x: 700,
    y: 500,
    radius: 84,
    cycle: 2.6,
    idle: 1.25,
    warn: 0.7,
    blast: 0.65,
    startAt: 0.35,
  },
  {
    id: 'chomp-gate',
    type: 'chompGate',
    label: 'Chomp Gate',
    x: 1080,
    y: 430,
    w: 36,
    h: 140,
    cycle: 3.2,
    open: 1.35,
    warn: 0.35,
    closed: 1.5,
    startAt: 2.0,
  },
];

const exitPad: Rect = { x: 1132, y: 474, w: 102, h: 156 };

export const GRISTLES_GRUB_VAULT: LevelDef = {
  id: 'gristles-grub-vault',
  name: "Gristle's Grub Vault",
  owner: 'Granny Gristle',
  duration: RUN.duration,
  start: { x: 236, y: 606 },
  loot: { characterId: 'wobblet', x: 937, y: 192, radius: 50 },
  exit: {
    x: exitPad.x + exitPad.w / 2,
    y: exitPad.y + exitPad.h / 2,
    pad: exitPad,
  },
  walls: [...outerWalls, ...exitPartition, ...lootNookWalls, ...setDressing],
  traps,
};

/** Active slice levels. Add new LevelDefs here when the game grows. */
export const LEVELS: LevelDef[] = [GRISTLES_GRUB_VAULT];

export const ACTIVE_LEVEL: LevelDef = LEVELS[0];
