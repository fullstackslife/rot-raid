import { easeInOutCubic, mod } from './geometry';
import type {
  ChompGateTrap,
  GeyserTrap,
  LevelTrap,
  TrapPhase,
  WhirlvineTrap,
} from './types';

export interface WhirlvinePose {
  type: 'whirlvine';
  phase: Extract<TrapPhase, 'rest' | 'windup' | 'spinning' | 'recover'>;
  angle: number;
  progress: number;
}

export interface GeyserPose {
  type: 'geyser';
  phase: Extract<TrapPhase, 'idle' | 'warn' | 'blast'>;
  progress: number;
}

export interface ChompGatePose {
  type: 'chompGate';
  phase: Extract<TrapPhase, 'open' | 'warn' | 'closed'>;
  /** 1 = fully open, 0 = jaws shut. */
  openness: number;
  progress: number;
}

export type TrapPose = WhirlvinePose | GeyserPose | ChompGatePose;

export function whirlvinePose(trap: WhirlvineTrap, time: number): WhirlvinePose {
  const t = mod(time, trap.cycle);
  const windupStart = trap.rest;
  const spinStart = windupStart + trap.windup;
  const spinEnd = spinStart + trap.spin;

  if (t < windupStart) {
    return { type: 'whirlvine', phase: 'rest', angle: trap.restAngle, progress: t / trap.rest };
  }
  if (t < spinStart) {
    return {
      type: 'whirlvine',
      phase: 'windup',
      angle: trap.restAngle,
      progress: (t - windupStart) / trap.windup,
    };
  }
  if (t < spinEnd) {
    const progress = (t - spinStart) / trap.spin;
    return {
      type: 'whirlvine',
      phase: 'spinning',
      angle: trap.restAngle + Math.PI * 2 * easeInOutCubic(progress),
      progress,
    };
  }
  return {
    type: 'whirlvine',
    phase: 'recover',
    angle: trap.restAngle,
    progress: (t - spinEnd) / trap.recover,
  };
}

export function geyserPose(trap: GeyserTrap, time: number): GeyserPose {
  const t = mod(time + trap.startAt, trap.cycle);
  const warnStart = trap.idle;
  const blastStart = warnStart + trap.warn;

  if (t < warnStart) {
    return { type: 'geyser', phase: 'idle', progress: t / trap.idle };
  }
  if (t < blastStart) {
    return { type: 'geyser', phase: 'warn', progress: (t - warnStart) / trap.warn };
  }
  return {
    type: 'geyser',
    phase: 'blast',
    progress: (t - blastStart) / trap.blast,
  };
}

export function chompGatePose(trap: ChompGateTrap, time: number): ChompGatePose {
  const t = mod(time + trap.startAt, trap.cycle);
  const warnStart = trap.open;
  const closedStart = warnStart + trap.warn;

  if (t < warnStart) {
    return { type: 'chompGate', phase: 'open', openness: 1, progress: t / trap.open };
  }
  if (t < closedStart) {
    const progress = (t - warnStart) / trap.warn;
    // Jaws bare their teeth and close partway as a readable warning.
    return { type: 'chompGate', phase: 'warn', openness: 1 - 0.55 * progress, progress };
  }
  return {
    type: 'chompGate',
    phase: 'closed',
    openness: 0,
    progress: (t - closedStart) / trap.closed,
  };
}

export function trapPose(trap: LevelTrap, time: number): TrapPose {
  switch (trap.type) {
    case 'whirlvine':
      return whirlvinePose(trap, time);
    case 'geyser':
      return geyserPose(trap, time);
    case 'chompGate':
      return chompGatePose(trap, time);
  }
}
