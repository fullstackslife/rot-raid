export const VIEW = { width: 1280, height: 720, hudHeight: 72 } as const;

export const PHYSICS = {
  playerRadius: 18,
  walkSpeed: 252,
  carrySpeed: 234,
  acceleration: 16,
  invulnTime: 1.15,
  hitKnockback: 54,
  maxHearts: 3,
  lootRadius: 48,
  pickupDistance: 64,
  exitTriggerPad: 4,
  whirlvineHitPad: 11,
  geyserHitPad: 6,
  blockSnapDistance: 46,
} as const;

export const RUN = {
  duration: 60,
} as const;

export const SCORE_RULE = {
  loot: 1000,
  escape: 2000,
  perSecond: 60,
  perHeart: 250,
} as const;

export const STORAGE_KEYS = {
  best: 'rot-raid:best:v1',
  muted: 'rot-raid:muted:v1',
  levels: 'rot-raid:levels:v1',
} as const;

export const COLORS = {
  bgDeep: '#120b2a',
  bgMid: '#1c123d',
  floorA: '#34295f',
  floorB: '#2e2456',
  floorLine: '#40346f',
  floorEdge: '#1d143f',
  wall: '#59478d',
  wallTop: '#8d73cc',
  wallSide: '#2a1f52',
  outline: '#160d33',
  cream: '#fff4dc',
  muted: '#b9afdf',
  teal: '#35e7cc',
  tealDark: '#0d8f8f',
  lime: '#b8ff4f',
  limeDark: '#4a9c2d',
  pink: '#ff5db1',
  purple: '#9b6bff',
  orange: '#ff8a3d',
  red: '#ff5364',
  yellow: '#ffe36b',
  green: '#57c96a',
  greenDark: '#1d6a45',
  wood: '#8a5236',
  woodLight: '#c17a4c',
} as const;

export const FONT_DISPLAY = '"Arial Black", "Trebuchet MS", Impact, sans-serif';
export const FONT_UI = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
