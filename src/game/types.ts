export type GamePhase = 'title' | 'playing' | 'paused' | 'won' | 'lost';

export type TrapType = 'whirlvine' | 'geyser' | 'chompGate';

export type TrapPhase =
  | 'rest'
  | 'windup'
  | 'spinning'
  | 'recover'
  | 'idle'
  | 'warn'
  | 'blast'
  | 'open'
  | 'closed';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type WallKind = 'outer' | 'wall' | 'shelf' | 'crate';

export interface Wall extends Rect {
  kind: WallKind;
}

export interface WhirlvineTrap {
  id: string;
  type: 'whirlvine';
  label: string;
  x: number;
  y: number;
  reach: number;
  cycle: number;
  rest: number;
  windup: number;
  spin: number;
  recover: number;
  restAngle: number;
}

export interface GeyserTrap {
  id: string;
  type: 'geyser';
  label: string;
  x: number;
  y: number;
  radius: number;
  cycle: number;
  idle: number;
  warn: number;
  blast: number;
  startAt: number;
}

export interface ChompGateTrap {
  id: string;
  type: 'chompGate';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cycle: number;
  open: number;
  warn: number;
  closed: number;
  startAt: number;
}

export type LevelTrap = WhirlvineTrap | GeyserTrap | ChompGateTrap;

export interface LootSpot {
  characterId: string;
  x: number;
  y: number;
  radius: number;
}

export interface ExitDef {
  x: number;
  y: number;
  pad: Rect;
}

/** A pushable crate placed at level start. x and y are its centre. */
export interface BlockDef {
  id: string;
  x: number;
  y: number;
  size: number;
}

/** A pushable crate during a run. Locked crates stay put: one plugs a geyser, one jams a gate. */
export interface BlockState extends BlockDef {
  locked: boolean;
  plugId: string | null;
  jamId: string | null;
}

export interface LevelDef {
  id: string;
  name: string;
  owner: string;
  /** One short line that names the puzzle idea, shown on level select and in the HUD. */
  idea: string;
  /** True for levels in the level pack. False for the classic raid. */
  pack: boolean;
  duration: number;
  start: Vec2;
  loot: LootSpot;
  exit: ExitDef;
  walls: Wall[];
  traps: LevelTrap[];
  blocks: BlockDef[];
}

export interface LootCharacterDef {
  id: string;
  name: string;
  species: string;
  blurb: string;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  facing: Vec2;
  hearts: number;
  invuln: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  kind: 'circle' | 'square' | 'star' | 'droplet';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  size: number;
}

export interface ScoreBreakdown {
  loot: number;
  escape: number;
  time: number;
  hearts: number;
  total: number;
}

export type HitSource = 'whirlvine' | 'geyser' | 'gate';

export type LossSource = HitSource | 'time';

export interface RunResult {
  outcome: 'won' | 'lost';
  source?: LossSource;
  causeText: string;
  timeUsed: number;
  timeLeft: number;
  hearts: number;
  breakdown: ScoreBreakdown | null;
  score: number;
  best: number;
  newBest: boolean;
}
