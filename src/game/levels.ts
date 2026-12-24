import { RUN } from './config';
import type { BlockDef, ChompGateTrap, GeyserTrap, LevelDef, LevelTrap, Rect, Wall, WhirlvineTrap } from './types';

/**
 * Levels.
 *
 * GRISTLES_GRUB_VAULT is the original classic raid. PACK_LEVELS is the tool-puzzle
 * level pack: ten levels that teach one idea each, then combine the ideas.
 *
 * Every level uses the same arena: the inner floor is x 40..1240, y 102..682.
 * Tools:
 *   - Push crates: walk into a crate to push it. Push a crate onto a Gloop Geyser
 *     vent to plug it. Push a crate into a Chomp Gate gap to jam it open.
 *   - Gloop Geyser: blasts a circle. Wait out the blast, or plug the vent.
 *   - Chomp Gate: opens and shuts on a timer. Wait for open, or jam it.
 *   - Whirlvine: sweeps its ring while spinning. Cross the ring while it rests.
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
  idea: 'Steal Wobblet and escape the trap hall.',
  pack: false,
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
  blocks: [],
};

// ---------------------------------------------------------------------------
// Level pack builders
// ---------------------------------------------------------------------------

const BLOCK_SIZE = 48;

function wall(x: number, y: number, w: number, h: number): Wall {
  return { kind: 'wall', x, y, w, h };
}

function shelf(x: number, y: number, w: number, h: number): Wall {
  return { kind: 'shelf', x, y, w, h };
}

function decorCrate(x: number, y: number, size: number): Wall {
  return { kind: 'crate', x, y, w: size, h: size };
}

function crate(id: string, x: number, y: number): BlockDef {
  return { id, x, y, size: BLOCK_SIZE };
}

function exit(x: number, y: number, w = 102, h = 156): LevelDef['exit'] {
  return { x: x + w / 2, y: y + h / 2, pad: { x, y, w, h } };
}

/** Standard pack geyser: same readable warning rhythm as the classic one. */
function geyser(id: string, x: number, y: number): GeyserTrap {
  return {
    id,
    type: 'geyser',
    label: 'Gloop Geyser',
    x,
    y,
    radius: 84,
    cycle: 2.6,
    idle: 1.25,
    warn: 0.7,
    blast: 0.65,
    startAt: 0.35,
  };
}

/** Standard pack gate: open 1.35s, warning 0.35s, shut 1.5s. */
function gate(id: string, x: number, y: number, h: number, startAt = 2.0, open = 1.35): ChompGateTrap {
  return {
    id,
    type: 'chompGate',
    label: 'Chomp Gate',
    x,
    y,
    w: 36,
    h,
    cycle: 3.2,
    open,
    warn: 0.35,
    closed: 3.2 - open - 0.35,
    startAt,
  };
}

/**
 * Standard pack Whirlvine: a long rest, then a quick spin. The safe window is
 * recover + rest + windup = 2.9s, so a planned dash across the ring never needs luck.
 */
function whirlvine(id: string, x: number, y: number, reach = 170): WhirlvineTrap {
  return {
    id,
    type: 'whirlvine',
    label: 'Whirlvine',
    x,
    y,
    reach,
    cycle: 4.5,
    rest: 1.9,
    windup: 0.5,
    spin: 1.6,
    recover: 0.5,
    restAngle: Math.PI,
  };
}

export const PACK_LEVELS: LevelDef[] = [
  // 1. Push a crate out of a doorway.
  {
    id: 'pack-crate-in-the-way',
    name: 'Crate in the Way',
    owner: 'Gristle Garden',
    idea: 'Push the crate out of the doorway.',
    pack: true,
    duration: 30,
    start: { x: 170, y: 570 },
    loot: { characterId: 'wobblet', x: 930, y: 230, radius: 50 },
    exit: exit(1118, 480),
    walls: [
      ...outerWalls,
      wall(600, 102, 24, 328),
      wall(600, 570, 24, 112),
      shelf(70, 108, 150, 30),
      decorCrate(140, 200, 64),
      shelf(760, 108, 130, 30),
    ],
    traps: [],
    blocks: [crate('crate-a', 612, 500)],
  },

  // 2. Plug the Gloop Geyser with a crate.
  {
    id: 'pack-plop-and-plug',
    name: 'Plop and Plug',
    owner: 'Gristle Garden',
    idea: 'Push the crate onto the Gloop Geyser to plug it.',
    pack: true,
    duration: 45,
    start: { x: 640, y: 648 },
    loot: { characterId: 'wobblet', x: 330, y: 200, radius: 50 },
    exit: exit(1118, 140),
    walls: [
      ...outerWalls,
      wall(40, 370, 500, 20),
      wall(740, 370, 500, 20),
      shelf(80, 108, 160, 30),
      decorCrate(150, 560, 64),
      decorCrate(1080, 560, 70),
    ],
    traps: [geyser('geyser-a', 640, 380)],
    blocks: [crate('crate-a', 640, 590)],
  },

  // 3. Jam the Chomp Gate with a crate.
  {
    id: 'pack-hold-the-jaws',
    name: 'Hold the Jaws',
    owner: 'Gristle Garden',
    idea: 'Push the crate into the open Chomp Gate to jam it.',
    pack: true,
    duration: 45,
    start: { x: 170, y: 590 },
    loot: { characterId: 'wobblet', x: 1085, y: 240, radius: 50 },
    exit: exit(1118, 470),
    walls: [
      ...outerWalls,
      wall(940, 102, 24, 308),
      wall(940, 610, 24, 72),
      shelf(70, 110, 150, 30),
      decorCrate(150, 230, 64),
      shelf(1100, 108, 110, 30),
    ],
    traps: [gate('gate-a', 940, 410, 200)],
    blocks: [crate('crate-a', 840, 510)],
  },

  // 4. Cross the Whirlvine ring while the arm rests.
  {
    id: 'pack-whirlvine-weave',
    name: 'Whirlvine Weave',
    owner: 'Gristle Garden',
    idea: 'Cross the Whirlvine ring while the arm rests.',
    pack: true,
    duration: 45,
    start: { x: 180, y: 610 },
    loot: { characterId: 'wobblet', x: 1050, y: 220, radius: 50 },
    exit: exit(1118, 470),
    walls: [
      ...outerWalls,
      wall(340, 250, 520, 40),
      wall(340, 490, 520, 40),
      shelf(70, 110, 160, 30),
      decorCrate(70, 540, 56),
      shelf(1060, 108, 140, 30),
    ],
    traps: [whirlvine('whirlvine-a', 600, 390)],
    blocks: [],
  },

  // 5. Combine: plug a geyser, then jam a gate.
  {
    id: 'pack-steam-and-teeth',
    name: 'Steam and Teeth',
    owner: 'Gristle Garden',
    idea: 'Plug the geyser with one crate and jam the gate with the other.',
    pack: true,
    duration: 50,
    start: { x: 150, y: 600 },
    loot: { characterId: 'wobblet', x: 680, y: 200, radius: 50 },
    exit: exit(1118, 455),
    walls: [
      ...outerWalls,
      wall(420, 102, 20, 168),
      wall(420, 490, 20, 192),
      wall(940, 102, 24, 278),
      wall(940, 580, 24, 102),
      shelf(70, 108, 140, 30),
      decorCrate(150, 240, 64),
      shelf(520, 108, 120, 30),
      decorCrate(600, 540, 64),
    ],
    traps: [geyser('geyser-a', 430, 380), gate('gate-a', 940, 380, 200)],
    blocks: [crate('crate-a', 330, 380), crate('crate-b', 840, 500)],
  },

  // 6. Combine: plug a geyser, then dash through the Whirlvine ring.
  {
    id: 'pack-geyser-then-whirlvine',
    name: 'Geyser Then Whirlvine',
    owner: 'Gristle Garden',
    idea: 'Plug the geyser, then dash through the Whirlvine ring.',
    pack: true,
    duration: 50,
    start: { x: 140, y: 600 },
    loot: { characterId: 'wobblet', x: 1145, y: 220, radius: 50 },
    exit: exit(1118, 470),
    walls: [
      ...outerWalls,
      wall(420, 102, 20, 168),
      wall(420, 490, 20, 192),
      wall(580, 250, 480, 40),
      wall(580, 490, 480, 40),
      shelf(70, 108, 150, 28),
      decorCrate(90, 240, 60),
      decorCrate(470, 560, 64),
    ],
    traps: [geyser('geyser-a', 430, 380), whirlvine('whirlvine-a', 850, 390)],
    blocks: [crate('crate-a', 330, 380)],
  },

  // 7. Time the crate jam on the Whirlvine rest window.
  {
    id: 'pack-jam-while-it-rests',
    name: 'Jam While It Rests',
    owner: 'Gristle Garden',
    idea: 'Jam the gate inside the Whirlvine ring while the arm rests.',
    pack: true,
    duration: 50,
    start: { x: 150, y: 600 },
    loot: { characterId: 'wobblet', x: 1125, y: 215, radius: 50 },
    exit: exit(1118, 470),
    walls: [
      ...outerWalls,
      wall(980, 102, 24, 278),
      wall(980, 580, 24, 102),
      shelf(70, 110, 160, 30),
      decorCrate(150, 240, 64),
      decorCrate(680, 570, 64),
    ],
    traps: [whirlvine('whirlvine-a', 810, 460), gate('gate-a', 980, 380, 200)],
    blocks: [crate('crate-a', 600, 500)],
  },

  // 8. Push a crate two ways: left, then up onto the vent.
  {
    id: 'pack-corner-push',
    name: 'Corner Push',
    owner: 'Gristle Garden',
    idea: 'Push the crate left, then up onto the geyser vent.',
    pack: true,
    duration: 50,
    start: { x: 150, y: 600 },
    loot: { characterId: 'wobblet', x: 380, y: 200, radius: 50 },
    exit: exit(1118, 140),
    walls: [
      ...outerWalls,
      wall(40, 340, 540, 20),
      wall(740, 340, 500, 20),
      shelf(70, 108, 140, 30),
      decorCrate(120, 200, 64),
      decorCrate(120, 480, 64),
      decorCrate(1080, 590, 70),
    ],
    traps: [geyser('geyser-a', 660, 350)],
    blocks: [crate('crate-a', 860, 500)],
  },

  // 9. Jam one gate with a crate, then cross a second gate on its timer.
  {
    id: 'pack-jam-one-time-one',
    name: 'Jam One, Time One',
    owner: 'Gristle Garden',
    idea: 'Jam the first gate with the crate, then cross the second gate when it opens.',
    pack: true,
    duration: 50,
    start: { x: 140, y: 600 },
    loot: { characterId: 'wobblet', x: 690, y: 210, radius: 50 },
    exit: exit(1118, 460),
    walls: [
      ...outerWalls,
      wall(420, 102, 24, 278),
      wall(420, 580, 24, 102),
      wall(940, 102, 24, 278),
      wall(940, 580, 24, 102),
      shelf(70, 110, 150, 30),
      decorCrate(160, 230, 64),
      shelf(500, 108, 130, 28),
      decorCrate(600, 540, 64),
    ],
    traps: [gate('gate-a', 420, 380, 200), gate('gate-b', 940, 380, 200, 0.4, 1.2)],
    blocks: [crate('crate-a', 330, 500)],
  },

  // 10. Finale: plug, dash, jam, escape.
  {
    id: 'pack-the-whole-vault',
    name: 'The Whole Vault',
    owner: 'Gristle Garden',
    idea: 'Plug the geyser, dash past the Whirlvine, jam the gate and take Wobblet home.',
    pack: true,
    duration: 60,
    start: { x: 130, y: 600 },
    loot: { characterId: 'wobblet', x: 1150, y: 230, radius: 50 },
    exit: exit(1118, 470),
    walls: [
      ...outerWalls,
      wall(340, 102, 20, 168),
      wall(340, 490, 20, 192),
      wall(500, 250, 400, 40),
      wall(500, 490, 400, 40),
      wall(1020, 102, 24, 278),
      wall(1020, 580, 24, 102),
      shelf(70, 108, 140, 30),
      decorCrate(70, 520, 56),
      decorCrate(150, 240, 64),
      shelf(1056, 108, 140, 30),
    ],
    traps: [
      geyser('geyser-a', 350, 380),
      whirlvine('whirlvine-a', 700, 390),
      gate('gate-a', 1020, 380, 200),
    ],
    blocks: [crate('crate-a', 250, 380), crate('crate-b', 975, 500)],
  },
];

/** Every level in the game: the classic raid first, then the level pack. */
export const LEVELS: LevelDef[] = [GRISTLES_GRUB_VAULT, ...PACK_LEVELS];

export const ACTIVE_LEVEL: LevelDef = LEVELS[0];
