import { RotRaidGame } from '../../src/game/engine';
import { effectiveTrapPose } from '../../src/game/tools';
import type { ChompGateTrap, LevelDef, WhirlvineTrap } from '../../src/game/types';

/**
 * Headless harness for the real game loop. It stubs the canvas, sound and input, and
 * steps requestAnimationFrame by hand with a fixed 60 fps step. Tests use it to play
 * each level with a fixed, deterministic script of moves.
 */

function makeContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop() {} };
  const target: Record<string | symbol, unknown> = {};
  return new Proxy(target, {
    get(t, prop) {
      if (prop in t) {
        return t[prop];
      }
      if (prop === 'measureText') {
        return () => ({ width: 60 });
      }
      if (
        prop === 'createLinearGradient' ||
        prop === 'createRadialGradient' ||
        prop === 'createPattern'
      ) {
        return () => gradient;
      }
      if (prop === 'canvas') {
        return {};
      }
      return () => undefined;
    },
    set(t, prop, value) {
      t[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

const soundStub = new Proxy(
  {},
  {
    get() {
      return () => undefined;
    },
  },
);

type Move = { x: number; y: number };

export interface Headless {
  game: RotRaidGame;
  step(frames?: number): void;
  dispose(): void;
}

export function createHeadless(level: LevelDef, move: () => Move): Headless {
  let pending: FrameRequestCallback | null = null;
  let timestamp = 0;
  const origRaf = globalThis.requestAnimationFrame;
  const origCancel = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    pending = cb;
    return 1;
  }) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = (() => {
    // no timers to cancel in the harness
  }) as typeof cancelAnimationFrame;

  const canvas = { getContext: () => makeContext() } as unknown as HTMLCanvasElement;
  const input = { getMove: move, clear() {} };
  const callbacks = { onPhaseChange: () => undefined, onAnnounce: () => undefined };
  const game = new RotRaidGame(
    canvas,
    input as never,
    soundStub as never,
    callbacks,
    level,
  );

  return {
    game,
    step(frames = 1) {
      for (let i = 0; i < frames; i += 1) {
        const cb = pending;
        pending = null;
        timestamp += 1000 / 60;
        if (cb) {
          cb(timestamp);
        }
      }
    },
    dispose() {
      globalThis.requestAnimationFrame = origRaf;
      globalThis.cancelAnimationFrame = origCancel;
    },
  };
}

export type Direction = 'up' | 'down' | 'left' | 'right';

const DIRS: Record<Direction, Move> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export type Action =
  | { type: 'goto'; x: number; y: number; tol?: number }
  | { type: 'wait'; until: (game: RotRaidGame) => boolean }
  | { type: 'hold'; dir: Direction; until: (game: RotRaidGame) => boolean };

export interface SolveResult {
  won: boolean;
  hearts: number;
  runTime: number;
  timeLeft: number;
  score: number;
  x: number;
  y: number;
  actionsDone: number;
  actionsTotal: number;
  blocks: Array<{ id: string; x: number; y: number; locked: boolean; plugId: string | null; jamId: string | null }>;
}

/** Plays the level with the real game loop until it wins, loses or time runs out. */
export function solve(level: LevelDef, actions: readonly Action[]): SolveResult {
  let index = 0;
  let move: Move = { x: 0, y: 0 };
  const botMove = (): Move => move;

  const headless = createHeadless(level, botMove);
  const { game } = headless;
  try {
    game.startRun();
    const maxFrames = Math.ceil(level.duration * 60) + 120;
    for (let frame = 0; frame < maxFrames; frame += 1) {
      while (index < actions.length) {
        const action = actions[index];
        if (action.type === 'goto') {
          const dx = action.x - game.player.x;
          const dy = action.y - game.player.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= (action.tol ?? 6)) {
            index += 1;
            continue;
          }
          move = { x: dx / dist, y: dy / dist };
          break;
        }
        if (action.type === 'wait') {
          if (action.until(game)) {
            index += 1;
            continue;
          }
          move = { x: 0, y: 0 };
          break;
        }
        if (action.until(game)) {
          index += 1;
          continue;
        }
        move = DIRS[action.dir];
        break;
      }
      if (index >= actions.length) {
        move = { x: 0, y: 0 };
      }
      if (game.phase !== 'playing') {
        break;
      }
      headless.step(1);
    }
    const snapshot = game.getSnapshot();
    return {
      won: game.phase === 'won',
      hearts: snapshot.hearts,
      runTime: snapshot.runTime,
      timeLeft: snapshot.timeLeft,
      score: snapshot.result?.score ?? 0,
      x: snapshot.x,
      y: snapshot.y,
      actionsDone: index,
      actionsTotal: actions.length,
      blocks: snapshot.blocks,
    };
  } finally {
    headless.dispose();
  }
}

export function findGate(game: RotRaidGame, id: string): ChompGateTrap {
  const gate = game.level.traps.find((trap): trap is ChompGateTrap => trap.id === id && trap.type === 'chompGate');
  if (!gate) {
    throw new Error(`Missing gate ${id}`);
  }
  return gate;
}

export function findWhirlvine(game: RotRaidGame, id: string): WhirlvineTrap {
  const vine = game.level.traps.find(
    (trap): trap is WhirlvineTrap => trap.id === id && trap.type === 'whirlvine',
  );
  if (!vine) {
    throw new Error(`Missing Whirlvine ${id}`);
  }
  return vine;
}

/** True at the start of a gate's open window, so a push or dash has the full window. */
export function gateOpenFresh(game: RotRaidGame, id: string): boolean {
  const gate = findGate(game, id);
  const pose = effectiveTrapPose(gate, game.runTime, game.blocks);
  return pose.type === 'chompGate' && pose.phase === 'open' && pose.progress < 0.25;
}

/** True at the start of the Whirlvine safe window (spin just ended). */
export function whirlvineRests(game: RotRaidGame, id: string): boolean {
  const vine = findWhirlvine(game, id);
  const pose = effectiveTrapPose(vine, game.runTime, game.blocks);
  if (pose.type !== 'whirlvine') {
    return false;
  }
  if (pose.phase === 'recover') {
    return true;
  }
  return pose.phase === 'rest' && pose.progress < 0.2;
}
