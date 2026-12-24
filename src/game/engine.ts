import type { Sound } from './audio';
import { getLootCharacter } from './characters';
import { COLORS, PHYSICS } from './config';
import {
  circleHitsRect,
  clamp,
  closestPointOnSegment,
  distance,
  moveCircleWithWalls,
  normalize,
  type Bounds,
} from './geometry';
import type { InputController } from './input';
import { ACTIVE_LEVEL } from './levels';
import { renderGame, type RenderState } from './render';
import { isNewBest, scoreEscape } from './scoring';
import { readBest, readLevelBest, writeBest, writeLevelBest } from './storage';
import { applyBlockRules, blockRect, effectiveTrapPose, gateRect, isGateJammed, rectsOverlap } from './tools';
import type {
  BlockState,
  ChompGateTrap,
  FloatingText,
  GamePhase,
  HitSource,
  LevelDef,
  LossSource,
  LootCharacterDef,
  Particle,
  PlayerState,
  Rect,
  RunResult,
  TrapPhase,
} from './types';

export interface RotRaidCallbacks {
  onPhaseChange: (phase: GamePhase, result: RunResult | null) => void;
  onAnnounce?: (message: string) => void;
}

export interface GameSnapshot {
  phase: GamePhase;
  levelId: string;
  runTime: number;
  timeLeft: number;
  hasLoot: boolean;
  hearts: number;
  x: number;
  y: number;
  best: number;
  tip: string | null;
  gatePhase: TrapPhase;
  gateOpen: boolean;
  blocks: Array<{ id: string; x: number; y: number; locked: boolean; plugId: string | null; jamId: string | null }>;
  particleCount: number;
  result: RunResult | null;
}

/**
 * RotRaidGame owns one run at a time. Level geometry, trap timings, cast and
 * scoring all live in their own modules, so new content can be added without
 * changing this loop.
 */
export class RotRaidGame implements RenderState {
  level: LevelDef;
  levelTag = '';
  loot: LootCharacterDef;
  readonly player: PlayerState;
  readonly particles: Particle[] = [];
  readonly floatingTexts: FloatingText[] = [];
  blocks: BlockState[] = [];

  phase: GamePhase = 'title';
  visualTime = 0;
  runTime = 0;
  timeLeft: number;
  hasLoot = false;
  best: number;
  shake = 0;
  hitFlash = 0;
  result: RunResult | null = null;

  private tipText: string | null = null;
  private tipUntil = 0;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bounds: Bounds;
  private readonly lastPhases: Partial<Record<string, TrapPhase>> = {};
  private lastTs: number | null = null;
  private skipNextDt = false;
  private dustAcc = 0;
  private lastTickSecond = -1;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly input: InputController,
    private readonly sound: Sound,
    private readonly callbacks: RotRaidCallbacks,
    level: LevelDef = ACTIVE_LEVEL,
  ) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D is not available in this browser.');
    }
    this.ctx = context;
    this.level = level;
    this.loot = getLootCharacter(level.loot.characterId);
    this.best = level.pack ? readLevelBest(level.id) : readBest();
    this.timeLeft = level.duration;
    this.resetBlocks();

    const radius = PHYSICS.playerRadius;
    this.bounds = {
      minX: 40 + radius,
      maxX: 1240 - radius,
      minY: 102 + radius,
      maxY: 682 - radius,
    };
    this.player = {
      x: level.start.x,
      y: level.start.y,
      vx: 0,
      vy: 0,
      r: radius,
      facing: { x: 1, y: 0 },
      hearts: PHYSICS.maxHearts,
      invuln: 0,
    };

    this.resetTrapPhaseCache(0);
    this.lastTs = performance.now();
    requestAnimationFrame(this.frame);
  }

  /** Contextual tutorial line, also exposed to the HUD renderer. */
  get tip(): string | null {
    return this.getTip();
  }

  /** Switches the loaded level. The next startRun uses this level and its saved best. */
  setLevel(level: LevelDef, tag = ''): void {
    this.level = level;
    this.levelTag = tag;
    this.loot = getLootCharacter(level.loot.characterId);
    this.best = level.pack ? readLevelBest(level.id) : readBest();
    this.timeLeft = level.duration;
    this.runTime = 0;
    this.hasLoot = false;
    this.result = null;
    this.resetBlocks();
    this.resetPlayer();
    this.resetTrapPhaseCache(0);
  }

  private resetBlocks(): void {
    this.blocks = this.level.blocks.map((def) => ({
      id: def.id,
      x: def.x,
      y: def.y,
      size: def.size,
      locked: false,
      plugId: null,
      jamId: null,
    }));
  }

  private resetPlayer(): void {
    this.player.x = this.level.start.x;
    this.player.y = this.level.start.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing.x = 1;
    this.player.facing.y = 0;
    this.player.hearts = PHYSICS.maxHearts;
    this.player.invuln = 0;
  }

  private gates(): ChompGateTrap[] {
    return this.level.traps.filter((trap): trap is ChompGateTrap => trap.type === 'chompGate');
  }

  startRun(): void {
    this.sound.unlock();
    this.input.clear();
    this.phase = 'playing';
    this.runTime = 0;
    this.timeLeft = this.level.duration;
    this.hasLoot = false;
    this.result = null;
    this.shake = 0;
    this.hitFlash = 0;
    this.particles.length = 0;
    this.floatingTexts.length = 0;
    this.tipText = null;
    this.tipUntil = 0;
    this.dustAcc = 0;
    this.lastTickSecond = -1;
    this.skipNextDt = true;

    this.resetBlocks();
    this.resetPlayer();

    this.resetTrapPhaseCache(0);
    this.sound.start();
    this.callbacks.onPhaseChange('playing', null);
    this.callbacks.onAnnounce?.(
      this.level.pack
        ? `Level started. ${this.level.idea}`
        : 'Raid started. Steal Wobblet from the top-right nook, then run to the exit.',
    );
  }

  pause(): void {
    if (this.phase !== 'playing') {
      return;
    }
    this.input.clear();
    this.phase = 'paused';
    this.callbacks.onPhaseChange('paused', null);
  }

  resume(): void {
    if (this.phase !== 'paused') {
      return;
    }
    this.skipNextDt = true;
    this.phase = 'playing';
    this.callbacks.onPhaseChange('playing', null);
  }

  togglePause(): void {
    if (this.phase === 'playing') {
      this.pause();
    } else if (this.phase === 'paused') {
      this.resume();
    }
  }

  getSnapshot(): GameSnapshot {
    const gate = this.gates()[0];
    const gatePose = gate ? effectiveTrapPose(gate, this.runTime, this.blocks) : null;
    const gatePhase: TrapPhase =
      gatePose && gatePose.type === 'chompGate' ? gatePose.phase : 'open';
    return {
      phase: this.phase,
      levelId: this.level.id,
      runTime: this.runTime,
      timeLeft: this.timeLeft,
      hasLoot: this.hasLoot,
      hearts: this.player.hearts,
      x: this.player.x,
      y: this.player.y,
      best: this.best,
      tip: this.tip,
      gatePhase,
      gateOpen: gatePhase === 'open',
      blocks: this.blocks.map((block) => ({
        id: block.id,
        x: block.x,
        y: block.y,
        locked: block.locked,
        plugId: block.plugId,
        jamId: block.jamId,
      })),
      particleCount: this.particles.length,
      result: this.result,
    };
  }

  // Test hooks. They are not wired to any button or key in the game.
  debugTeleport(x: number, y: number): void {
    this.player.x = x;
    this.player.y = y;
    this.player.vx = 0;
    this.player.vy = 0;
  }

  debugSetTimeLeft(seconds: number): void {
    this.timeLeft = clamp(seconds, 0, this.level.duration);
    this.runTime = this.level.duration - this.timeLeft;
  }

  debugHurtPlayer(source: HitSource = 'whirlvine'): void {
    this.player.invuln = 0;
    this.hurtPlayer(source, 1, 0, this.solidWalls(this.level.walls), false);
  }

  private readonly frame = (timestamp: number): void => {
    requestAnimationFrame(this.frame);
    let dt = (timestamp - (this.lastTs ?? timestamp)) / 1000;
    this.lastTs = timestamp;
    if (this.skipNextDt) {
      dt = 0;
      this.skipNextDt = false;
    }
    dt = clamp(dt, 0, 0.05);

    this.visualTime += dt;
    this.updateEffects(dt);
    if (this.phase === 'playing') {
      this.update(dt);
    }
    renderGame(this.ctx, this);
  };

  private resetTrapPhaseCache(time: number): void {
    for (const trap of this.level.traps) {
      this.lastPhases[trap.id] = effectiveTrapPose(trap, time, this.blocks).phase;
    }
  }

  private update(dt: number): void {
    this.runTime += dt;
    this.timeLeft = Math.max(0, this.level.duration - this.runTime);

    // Trap audio cues, plus the only moment a gate can snap on Nib.
    for (const trap of this.level.traps) {
      const pose = effectiveTrapPose(trap, this.runTime, this.blocks);
      const previous = this.lastPhases[trap.id];

      if (trap.type === 'whirlvine' && pose.type === 'whirlvine') {
        if (pose.phase === 'spinning' && previous !== 'spinning') {
          this.sound.whirlvine();
        }
      } else if (trap.type === 'geyser' && pose.type === 'geyser') {
        if (pose.phase === 'warn' && previous !== 'warn') {
          this.sound.geyserWarn();
        }
        if (pose.phase === 'blast' && previous !== 'blast') {
          this.sound.geyserBurst();
        }
      } else if (trap.type === 'chompGate' && pose.type === 'chompGate') {
        if (pose.phase === 'warn' && previous !== 'warn') {
          this.sound.gateWarn();
        }
        if (pose.phase === 'closed' && previous !== 'closed') {
          this.sound.gateClose();
          this.chompPlayerIfInGap(trap);
          if (this.phase !== 'playing') {
            this.lastPhases[trap.id] = pose.phase;
            return;
          }
        }
      }
      this.lastPhases[trap.id] = pose.phase;
    }

    // Every shut gate joins the wall list, so Nib cannot walk through shut jaws.
    // A gate jammed by a crate stays open and never counts as a wall.
    const closedGates: Rect[] = [];
    for (const trap of this.level.traps) {
      if (trap.type !== 'chompGate') {
        continue;
      }
      const pose = effectiveTrapPose(trap, this.runTime, this.blocks);
      if (pose.type === 'chompGate' && pose.phase === 'closed') {
        closedGates.push(gateRect(trap));
      }
    }
    const walls: readonly Rect[] = closedGates.length > 0 ? [...this.level.walls, ...closedGates] : this.level.walls;

    // Movement: keyboard or touch stick feeds the same vector.
    const move = this.input.getMove();
    const speed = this.hasLoot ? PHYSICS.carrySpeed : PHYSICS.walkSpeed;
    const blend = 1 - Math.exp(-PHYSICS.acceleration * dt);
    this.player.vx += (move.x * speed - this.player.vx) * blend;
    this.player.vy += (move.y * speed - this.player.vy) * blend;

    if (Math.hypot(move.x, move.y) > 0.1) {
      const desired = normalize(move.x, move.y);
      const turn = Math.min(1, dt * 15);
      const nextFacing = normalize(
        this.player.facing.x + (desired.x - this.player.facing.x) * turn,
        this.player.facing.y + (desired.y - this.player.facing.y) * turn,
      );
      if (nextFacing.x !== 0 || nextFacing.y !== 0) {
        this.player.facing.x = nextFacing.x;
        this.player.facing.y = nextFacing.y;
      }
    }

    this.movePlayerWithBlocks(dt, walls);

    if (this.player.invuln > 0) {
      this.player.invuln = Math.max(0, this.player.invuln - dt);
    }

    // Tiny dust puffs while moving.
    if (Math.hypot(this.player.vx, this.player.vy) > 40) {
      this.dustAcc += dt;
      if (this.dustAcc >= 0.085) {
        this.dustAcc = 0;
        this.spawnDust();
      }
    } else {
      this.dustAcc = 0;
    }

    // Steal: touching Wobblet picks it up automatically.
    if (
      !this.hasLoot &&
      distance(this.player.x, this.player.y, this.level.loot.x, this.level.loot.y) <=
        PHYSICS.pickupDistance
    ) {
      this.stealLoot();
    }

    // Escape is checked before trap damage. Touching the visible EXIT pad wins.
    if (
      this.hasLoot &&
      circleHitsRect(this.player.x, this.player.y, PHYSICS.exitTriggerPad, this.level.exit.pad)
    ) {
      this.finishWin();
      return;
    }

    // Trap damage
    if (this.player.invuln <= 0) {
      const knockWalls = this.solidWalls(walls);
      for (const trap of this.level.traps) {
        const pose = effectiveTrapPose(trap, this.runTime, this.blocks);
        if (trap.type === 'whirlvine' && pose.type === 'whirlvine' && pose.phase === 'spinning') {
          const tipX = trap.x + Math.cos(pose.angle) * trap.reach;
          const tipY = trap.y + Math.sin(pose.angle) * trap.reach;
          const closest = closestPointOnSegment(
            this.player.x,
            this.player.y,
            trap.x,
            trap.y,
            tipX,
            tipY,
          );
          const dx = this.player.x - closest.x;
          const dy = this.player.y - closest.y;
          const d = Math.hypot(dx, dy);
          if (d < this.player.r + PHYSICS.whirlvineHitPad) {
            const dir =
              d > 0.001
                ? { x: dx / d, y: dy / d }
                : normalize(this.player.x - trap.x, this.player.y - trap.y);
            this.hurtPlayer('whirlvine', dir.x, dir.y, knockWalls, true);
            if (this.phase !== 'playing') {
              return;
            }
          }
        } else if (trap.type === 'geyser' && pose.type === 'geyser' && pose.phase === 'blast') {
          const dx = this.player.x - trap.x;
          const dy = this.player.y - trap.y;
          const d = Math.hypot(dx, dy);
          if (d < trap.radius + PHYSICS.geyserHitPad) {
            const dir =
              d > 0.001
                ? { x: dx / d, y: dy / d }
                : { x: -this.player.facing.x, y: -this.player.facing.y };
            this.hurtPlayer('geyser', dir.x, dir.y, knockWalls, true);
            if (this.phase !== 'playing') {
              return;
            }
          }
        }
      }
    }

    // Clock
    if (this.timeLeft <= 0) {
      this.finishLoss('time');
      return;
    }

    const second = Math.ceil(this.timeLeft);
    if (second <= 5 && second > 0 && second !== this.lastTickSecond) {
      this.lastTickSecond = second;
      this.sound.tick();
    }
  }

  /** Static walls plus crates, for knockback and other non-pushing moves. */
  private solidWalls(walls: readonly Rect[]): readonly Rect[] {
    return [...walls, ...this.blocks.map(blockRect)];
  }

  /** Walls plus every gate gap that is shut right now, plus every crate except one. */
  private wallsForBlock(block: BlockState): Rect[] {
    const rects: Rect[] = [...this.level.walls];
    for (const trap of this.level.traps) {
      if (trap.type !== 'chompGate') {
        continue;
      }
      const pose = effectiveTrapPose(trap, this.runTime, this.blocks);
      if (pose.type === 'chompGate' && pose.phase === 'closed') {
        rects.push(gateRect(trap));
      }
    }
    for (const other of this.blocks) {
      if (other !== block) {
        rects.push(blockRect(other));
      }
    }
    return rects;
  }

  /** Moves Nib in short steps. Crates block the way and move when Nib pushes them. */
  private movePlayerWithBlocks(dt: number, walls: readonly Rect[]): void {
    const dx = this.player.vx * dt;
    const dy = this.player.vy * dt;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
    const stepX = dx / steps;
    const stepY = dy / steps;
    for (let i = 0; i < steps; i += 1) {
      if (stepX !== 0) {
        this.movePlayerAxis('x', stepX, walls);
      }
      if (stepY !== 0) {
        this.movePlayerAxis('y', stepY, walls);
      }
    }
  }

  private movePlayerAxis(axis: 'x' | 'y', amount: number, walls: readonly Rect[]): void {
    const p = this.player;
    const r = p.r;
    if (axis === 'x') {
      moveCircleWithWalls(p, amount, 0, r, walls, this.bounds);
    } else {
      moveCircleWithWalls(p, 0, amount, r, walls, this.bounds);
    }

    for (const block of this.blocks) {
      const rect = blockRect(block);
      if (!circleHitsRect(p.x, p.y, r, rect)) {
        continue;
      }
      if (this.pushOrStopAtBlock(block, rect, axis, amount)) {
        continue;
      }
      // Corner or side contact: slide Nib out of the crate along the contact normal.
      const nearX = clamp(p.x, rect.x, rect.x + rect.w);
      const nearY = clamp(p.y, rect.y, rect.y + rect.h);
      let nx = p.x - nearX;
      let ny = p.y - nearY;
      const d = Math.hypot(nx, ny);
      if (d > 0.001) {
        nx /= d;
        ny /= d;
        const overlap = r - d;
        if (axis === 'x') {
          p.x += nx * overlap;
        } else {
          p.y += ny * overlap;
        }
      } else if (axis === 'x') {
        p.x = amount > 0 ? rect.x - r : rect.x + rect.w + r;
      } else {
        p.y = amount > 0 ? rect.y - r : rect.y + rect.h + r;
      }
      p.x = clamp(p.x, this.bounds.minX, this.bounds.maxX);
      p.y = clamp(p.y, this.bounds.minY, this.bounds.maxY);
    }
  }

  /**
   * Flat face contact: try to push the crate. Returns false for corner contact so the
   * caller can slide Nib out. When the crate cannot move, Nib stops at the face.
   */
  private pushOrStopAtBlock(
    block: BlockState,
    rect: Rect,
    axis: 'x' | 'y',
    amount: number,
  ): boolean {
    if (amount === 0) {
      return false;
    }
    const p = this.player;
    const r = p.r;
    const dir = Math.sign(amount);
    const aligned =
      axis === 'x'
        ? Math.abs(p.y - block.y) <= block.size / 2
        : Math.abs(p.x - block.x) <= block.size / 2;
    const approaching =
      axis === 'x'
        ? dir > 0
          ? p.x <= block.x
          : p.x >= block.x
        : dir > 0
          ? p.y <= block.y
          : p.y >= block.y;
    if (!aligned || !approaching) {
      return false;
    }
    const penetration =
      axis === 'x'
        ? dir > 0
          ? p.x + r - rect.x
          : rect.x + rect.w - (p.x - r)
        : dir > 0
          ? p.y + r - rect.y
          : rect.y + rect.h - (p.y - r);
    if (penetration > 0 && this.tryMoveBlock(block, axis, dir * penetration)) {
      return true;
    }
    if (axis === 'x') {
      p.x = dir > 0 ? rect.x - r : rect.x + rect.w + r;
      p.vx = 0;
    } else {
      p.y = dir > 0 ? rect.y - r : rect.y + rect.h + r;
      p.vy = 0;
    }
    return true;
  }

  private tryMoveBlock(block: BlockState, axis: 'x' | 'y', delta: number): boolean {
    if (block.locked || delta === 0) {
      return false;
    }
    const nx = block.x + (axis === 'x' ? delta : 0);
    const ny = block.y + (axis === 'y' ? delta : 0);
    const candidate: Rect = {
      x: nx - block.size / 2,
      y: ny - block.size / 2,
      w: block.size,
      h: block.size,
    };
    // Crates stay on the playfield floor.
    if (
      candidate.x < 40 ||
      candidate.y < 102 ||
      candidate.x + candidate.w > 1240 ||
      candidate.y + candidate.h > 682
    ) {
      return false;
    }
    for (const wall of this.wallsForBlock(block)) {
      if (rectsOverlap(candidate, wall)) {
        return false;
      }
    }
    block.x = nx;
    block.y = ny;
    applyBlockRules(this.level, block);
    return true;
  }

  private chompPlayerIfInGap(gate: ChompGateTrap): void {
    const rect: Rect = { x: gate.x, y: gate.y, w: gate.w, h: gate.h };
    if (!circleHitsRect(this.player.x, this.player.y, this.player.r, rect)) {
      return;
    }

    const goLeft =
      this.player.x < rect.x + rect.w / 2 ||
      (this.player.x === rect.x + rect.w / 2 && this.player.facing.x < 0);
    this.player.x = goLeft ? rect.x - this.player.r - 4 : rect.x + rect.w + this.player.r + 4;
    this.player.y = clamp(
      this.player.y,
      rect.y + this.player.r + 2,
      rect.y + rect.h - this.player.r - 2,
    );
    this.player.vx = 0;
    this.player.vy = 0;

    // Always push Nib out of the jaws; damage only applies if not invulnerable.
    this.hurtPlayer('gate', 0, 0, this.level.walls, false);
  }

  private hurtPlayer(
    source: HitSource,
    dirX: number,
    dirY: number,
    walls: readonly Rect[],
    knockback: boolean,
  ): boolean {
    if (this.phase !== 'playing' || this.player.invuln > 0) {
      return false;
    }

    this.player.hearts = Math.max(0, this.player.hearts - 1);
    this.player.invuln = PHYSICS.invulnTime;
    this.shake = 13;
    this.hitFlash = 1;

    if (knockback) {
      const dir = normalize(dirX, dirY);
      if (dir.x !== 0 || dir.y !== 0) {
        moveCircleWithWalls(
          this.player,
          dir.x * PHYSICS.hitKnockback,
          dir.y * PHYSICS.hitKnockback,
          this.player.r,
          walls,
          this.bounds,
        );
      }
    }

    const label =
      source === 'whirlvine' ? 'Whirlvine' : source === 'geyser' ? 'Gloop Geyser' : 'Chomp Gate';
    this.spawnHitBurst(source);
    this.floatingTexts.push({
      x: this.player.x,
      y: this.player.y - 46,
      vy: -46,
      life: 0.8,
      maxLife: 0.8,
      text: 'OUCH!',
      color: COLORS.yellow,
      size: 26,
    });
    this.tipText = `Ouch! Watch the ${label}.`;
    this.tipUntil = this.visualTime + 1.5;
    this.sound.hurt();

    if (this.player.hearts <= 0) {
      this.finishLoss(source);
    }
    return true;
  }

  private stealLoot(): void {
    this.hasLoot = true;
    this.tipText = null;
    this.tipUntil = 0;
    this.sound.loot();
    this.spawnLootBurst();
    this.floatingTexts.push({
      x: this.level.loot.x,
      y: this.level.loot.y - 56,
      vy: -44,
      life: 1.05,
      maxLife: 1.05,
      text: 'GOT WOBBLET!',
      color: COLORS.lime,
      size: 27,
    });
    this.callbacks.onAnnounce?.('Wobblet stolen! Run to the exit.');
  }

  private finishWin(): void {
    const breakdown = scoreEscape(this.timeLeft, this.player.hearts);
    const previousBest = this.best;
    const newBest = isNewBest(breakdown.total, previousBest);
    if (newBest) {
      this.best = breakdown.total;
      if (this.level.pack) {
        writeLevelBest(this.level.id, this.best);
      } else {
        writeBest(this.best);
      }
    }

    const result: RunResult = {
      outcome: 'won',
      causeText: "Wobblet is safe. Gristle's vault is lighter.",
      timeUsed: this.runTime,
      timeLeft: this.timeLeft,
      hearts: this.player.hearts,
      breakdown,
      score: breakdown.total,
      best: this.best,
      newBest,
    };
    this.result = result;
    this.phase = 'won';
    this.player.vx = 0;
    this.player.vy = 0;
    this.input.clear();
    this.spawnConfetti(110);
    this.sound.escape();
    this.callbacks.onPhaseChange('won', result);
    this.callbacks.onAnnounce?.(
      `Escaped with Wobblet. Score ${breakdown.total}${newBest ? '. New best.' : '.'}`,
    );
  }

  private finishLoss(source: LossSource): void {
    let causeText = 'The traps got you.';
    if (source === 'time') {
      causeText = 'The clock ran out before you reached the exit.';
    } else if (source === 'whirlvine') {
      causeText = 'The Whirlvine swept you off your feet.';
    } else if (source === 'geyser') {
      causeText = 'The Gloop Geyser launched you into the rafters.';
    } else if (source === 'gate') {
      causeText = 'The Chomp Gate snapped shut on you.';
    }

    const result: RunResult = {
      outcome: 'lost',
      source,
      causeText,
      timeUsed: this.runTime,
      timeLeft: this.timeLeft,
      hearts: this.player.hearts,
      breakdown: null,
      score: 0,
      best: this.best,
      newBest: false,
    };
    this.result = result;
    this.phase = 'lost';
    this.player.vx = 0;
    this.player.vy = 0;
    this.input.clear();
    this.sound.lose();
    this.callbacks.onPhaseChange('lost', result);
    this.callbacks.onAnnounce?.(`Busted. ${causeText}`);
  }

  private getTip(): string | null {
    if (this.phase !== 'playing') {
      return null;
    }
    if (this.tipText && this.visualTime < this.tipUntil) {
      return this.tipText;
    }
    // Show the one-line puzzle idea at the start of every pack level.
    if (this.level.pack && this.runTime < 4.5) {
      return this.level.idea;
    }

    let closedNearGate = false;
    for (const gate of this.gates()) {
      if (isGateJammed(gate, this.blocks)) {
        continue;
      }
      const gateX = gate.x + gate.w / 2;
      const gateY = gate.y + gate.h / 2;
      if (distance(this.player.x, this.player.y, gateX, gateY) < 170) {
        const pose = effectiveTrapPose(gate, this.runTime, this.blocks);
        if (pose.type === 'chompGate' && pose.phase !== 'open') {
          closedNearGate = true;
          break;
        }
      }
    }

    if (this.hasLoot) {
      if (closedNearGate) {
        return 'Wait for the Chomp Gate to open!';
      }
      if (this.timeLeft <= 10) {
        return '10 seconds! Run for the EXIT!';
      }
      return 'Got Wobblet! Run for the EXIT!';
    }

    if (this.timeLeft <= 10) {
      return '10 seconds! Grab Wobblet and run!';
    }
    if (distance(this.player.x, this.player.y, this.level.loot.x, this.level.loot.y) < 135) {
      return 'Touch Wobblet to steal!';
    }
    if (!this.level.pack) {
      return 'Steal Wobblet from the top-right nook. Dodge the traps!';
    }
    return 'Grab Wobblet, then find a way to the EXIT!';
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-particle.drag * dt);
      particle.vx *= drag;
      particle.vy = particle.vy * drag + particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const item = this.floatingTexts[i];
      item.life -= dt;
      if (item.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      item.y += item.vy * dt;
      item.vy *= Math.exp(-1.5 * dt);
    }

    this.shake = Math.max(0, this.shake - dt * 40);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3.4);
  }

  private addParticle(particle: Particle): void {
    if (this.particles.length < 280) {
      this.particles.push(particle);
    }
  }

  private randomBetween(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  private spawnDust(): void {
    this.addParticle({
      x: this.player.x + this.randomBetween(-8, 8),
      y: this.player.y + 15 + this.randomBetween(-2, 3),
      vx: -this.player.vx * 0.12 + this.randomBetween(-14, 14),
      vy: this.randomBetween(-25, -6),
      life: 0.32,
      maxLife: 0.32,
      size: this.randomBetween(2.5, 5),
      color: '#b7a9ec',
      gravity: -10,
      drag: 3,
      kind: 'circle',
    });
  }

  private spawnLootBurst(): void {
    const palette = [COLORS.lime, COLORS.pink, COLORS.yellow, COLORS.teal, COLORS.cream];
    for (let i = 0; i < 34; i += 1) {
      const angle = this.randomBetween(0, Math.PI * 2);
      const speed = this.randomBetween(70, 260);
      const kindRoll = Math.random();
      this.addParticle({
        x: this.level.loot.x + this.randomBetween(-12, 12),
        y: this.level.loot.y + this.randomBetween(-8, 12),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        life: this.randomBetween(0.5, 0.95),
        maxLife: 0.95,
        size: this.randomBetween(3.5, 7.5),
        color: palette[i % palette.length],
        gravity: 300,
        drag: 2.1,
        kind: kindRoll < 0.45 ? 'square' : kindRoll < 0.8 ? 'star' : 'circle',
      });
    }
  }

  private spawnHitBurst(source: HitSource): void {
    const palette =
      source === 'geyser'
        ? [COLORS.purple, COLORS.pink, COLORS.yellow]
        : source === 'gate'
          ? [COLORS.green, COLORS.cream, COLORS.yellow]
          : [COLORS.red, COLORS.orange, COLORS.yellow];
    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * Math.PI * 2 + this.randomBetween(-0.25, 0.25);
      const speed = this.randomBetween(70, 220);
      this.addParticle({
        x: this.player.x,
        y: this.player.y - 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: this.randomBetween(0.35, 0.65),
        maxLife: 0.65,
        size: this.randomBetween(4, 8),
        color: palette[i % palette.length],
        gravity: 300,
        drag: 2.6,
        kind: i % 2 === 0 ? 'star' : 'circle',
      });
    }
  }

  private spawnConfetti(count: number): void {
    const palette = [COLORS.lime, COLORS.pink, COLORS.yellow, COLORS.teal, COLORS.cream, COLORS.orange];
    for (let i = 0; i < count; i += 1) {
      const kindRoll = Math.random();
      this.addParticle({
        x: this.randomBetween(160, 1120),
        y: this.randomBetween(70, 170),
        vx: this.randomBetween(-140, 140),
        vy: this.randomBetween(-80, 120),
        life: this.randomBetween(1.3, 2.4),
        maxLife: 2.4,
        size: this.randomBetween(5, 10),
        color: palette[i % palette.length],
        gravity: 250,
        drag: 1.1,
        kind: kindRoll < 0.5 ? 'square' : kindRoll < 0.8 ? 'circle' : 'star',
      });
    }
  }
}
