import type { MoveId, MoveSpec } from './types';

export const STAGE_CONFIG = {
  minX: -10,
  maxX: 10,
  groundY: 0,
  gravity: 30,
  dt: 1 / 60,
  tickHz: 60,
  p1SpawnX: -4,
  p2SpawnX: 4,
  walkSpeed: 5.5,
  jumpVelocity: 11.5,
  dashSpeed: 14.5,
  minBodyDistance: 0.95,
  maxHp: 100,
  maxMeter: 100,
  roundSeconds: 99,
  roundFrames: 99 * 60,
  roundsToWin: 2,
  roundIntroFrames: 60,
  roundEndFrames: 90,
} as const;

export const COMBO_SCALING = [1.0, 0.85, 0.7] as const;
export const PARRY_WINDOW_FRAMES = 4;
export const PARRY_METER_BONUS = 25;
export const PARRY_STAGGER_FRAMES = 24;
export const GUARD_DAMAGE_MULTIPLIER = 0.25;
export const DASH_TOTAL_FRAMES = 12;
export const DASH_IFRAMES = 8;
export const HITSTOP_FRAMES = 4;
export const INPUT_BUFFER_FRAMES = 6;

export const FRAME_DATA: Record<MoveId, MoveSpec> = {
  jab: {
    id: 'jab',
    label: 'Jab',
    startupFrames: 4,
    activeFrames: 3,
    recoveryFrames: 7,
    totalFrames: 14,
    damage: 8,
    meterCost: 0,
    meterGainOnHit: 15,
    meterGainOnGuard: 6,
    defenderMeterGainOnHit: 8,
    range: 2.1,
    hitHeight: 2.2,
    hitstunFrames: 16,
    blockstunFrames: 9,
    knockbackX: 0.45,
    guardPushbackX: 0.7,
    launchVy: 0,
    forwardStepX: 0.12,
    canCancelInto: ['heavy'],
  },
  heavy: {
    id: 'heavy',
    label: 'Heavy Strike',
    startupFrames: 10,
    activeFrames: 4,
    recoveryFrames: 14,
    totalFrames: 28,
    damage: 18,
    meterCost: 0,
    meterGainOnHit: 22,
    meterGainOnGuard: 9,
    defenderMeterGainOnHit: 10,
    range: 2.5,
    hitHeight: 2.3,
    hitstunFrames: 20,
    blockstunFrames: 13,
    knockbackX: 0.65,
    guardPushbackX: 1.05,
    launchVy: 0,
    forwardStepX: 0.35,
    canCancelInto: ['launcher', 'special'],
  },
  launcher: {
    id: 'launcher',
    label: 'Sky Launcher',
    startupFrames: 8,
    activeFrames: 4,
    recoveryFrames: 12,
    totalFrames: 24,
    damage: 12,
    meterCost: 0,
    meterGainOnHit: 20,
    meterGainOnGuard: 8,
    defenderMeterGainOnHit: 10,
    range: 2.4,
    hitHeight: 2.6,
    hitstunFrames: 26,
    blockstunFrames: 12,
    knockbackX: 0.85,
    guardPushbackX: 1.0,
    launchVy: 11.5,
    forwardStepX: 0.35,
    canCancelInto: [],
  },
  special: {
    id: 'special',
    label: 'Overdrive Lance',
    startupFrames: 12,
    activeFrames: 6,
    recoveryFrames: 16,
    totalFrames: 34,
    damage: 32,
    meterCost: 100,
    meterGainOnHit: 0,
    meterGainOnGuard: 0,
    defenderMeterGainOnHit: 15,
    range: 3.6,
    hitHeight: 2.8,
    hitstunFrames: 30,
    blockstunFrames: 16,
    knockbackX: 2.2,
    guardPushbackX: 1.6,
    launchVy: 6.5,
    forwardStepX: 0.5,
    canCancelInto: [],
  },
};

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
