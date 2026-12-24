import { PHYSICS } from './config';
import { trapPose, type TrapPose } from './traps';
import type { BlockDef, BlockState, ChompGateTrap, GeyserTrap, LevelDef, LevelTrap, Rect } from './types';

/**
 * Tool rules for the level pack.
 *
 * The three traps are tools that can be beaten or turned off:
 *   - Gloop Geyser: a pushable crate on the vent plugs it for good.
 *   - Chomp Gate: a pushable crate in the gap jams the jaws open for good.
 *   - Whirlvine: no crate rule. Cross its ring while the arm rests.
 */

export function blockRect(block: BlockDef | BlockState): Rect {
  return { x: block.x - block.size / 2, y: block.y - block.size / 2, w: block.size, h: block.size };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function gateRect(gate: ChompGateTrap): Rect {
  return { x: gate.x, y: gate.y, w: gate.w, h: gate.h };
}

export function isGeyserPlugged(trap: GeyserTrap, blocks: readonly BlockState[]): boolean {
  return blocks.some((block) => block.plugId === trap.id);
}

export function isGateJammed(gate: ChompGateTrap, blocks: readonly BlockState[]): boolean {
  return blocks.some((block) => block.jamId === gate.id);
}

/** Pose after crate effects: a plugged geyser stays idle; a jammed gate stays open. */
export function effectiveTrapPose(
  trap: LevelTrap,
  time: number,
  blocks: readonly BlockState[],
): TrapPose {
  if (trap.type === 'geyser' && isGeyserPlugged(trap, blocks)) {
    return { type: 'geyser', phase: 'idle', progress: 0 };
  }
  if (trap.type === 'chompGate' && isGateJammed(trap, blocks)) {
    return { type: 'chompGate', phase: 'open', openness: 1, progress: 0 };
  }
  return trapPose(trap, time);
}

/**
 * Applies the crate rules to a crate that just moved. A crate near a geyser vent
 * snaps onto the vent and locks. A crate that overlaps a gate gap locks and jams
 * the jaws. Returns true when the crate locked.
 */
export function applyBlockRules(level: LevelDef, block: BlockState): boolean {
  if (block.locked) {
    return false;
  }
  for (const trap of level.traps) {
    if (trap.type === 'geyser') {
      if (Math.hypot(block.x - trap.x, block.y - trap.y) <= PHYSICS.blockSnapDistance) {
        block.x = trap.x;
        block.y = trap.y;
        block.locked = true;
        block.plugId = trap.id;
        return true;
      }
    }
  }
  for (const trap of level.traps) {
    if (trap.type === 'chompGate' && rectsOverlap(blockRect(block), gateRect(trap))) {
      block.locked = true;
      block.jamId = trap.id;
      return true;
    }
  }
  return false;
}
