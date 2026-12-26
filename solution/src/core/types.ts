export type FighterId = 'P1' | 'P2';

export type MoveId = 'jab' | 'heavy' | 'launcher' | 'special';

export type MovePhase = 'NONE' | 'STARTUP' | 'ACTIVE' | 'RECOVERY';

export type FighterActionState =
  | 'IDLE'
  | 'WALK'
  | 'JUMP'
  | 'DASH'
  | 'ATTACK'
  | 'GUARD'
  | 'PARRY'
  | 'HITSTUN'
  | 'LAUNCHED'
  | 'STAGGER'
  | 'KO'
  | 'VICTORY';

export type MatchPhase =
  | 'TITLE'
  | 'ROUND_INTRO'
  | 'FIGHTING'
  | 'ROUND_END'
  | 'MATCH_END';

export type AiMode =
  | 'IDLE'
  | 'APPROACH'
  | 'DEFEND'
  | 'PUNISH'
  | 'COMBO'
  | 'OVERDRIVE';

export interface MoveSpec {
  id: MoveId;
  label: string;
  startupFrames: number;
  activeFrames: number;
  recoveryFrames: number;
  totalFrames: number;
  damage: number;
  meterCost: number;
  meterGainOnHit: number;
  meterGainOnGuard: number;
  defenderMeterGainOnHit: number;
  range: number;
  hitHeight: number;
  hitstunFrames: number;
  blockstunFrames: number;
  knockbackX: number;
  guardPushbackX: number;
  launchVy: number;
  forwardStepX: number;
  canCancelInto: readonly MoveId[];
}

export interface FighterInput {
  left?: boolean;
  right?: boolean;
  jump?: boolean;
  dash?: boolean;
  jab?: boolean;
  heavy?: boolean;
  launcher?: boolean;
  special?: boolean;
  pause?: boolean;
  restart?: boolean;
  start?: boolean;
}

export interface FighterState {
  id: FighterId;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  meter: number;
  maxMeter: number;
  state: FighterActionState;
  stateFramesLeft: number;
  currentMove: MoveId | null;
  moveFrame: number;
  movePhase: MovePhase;
  moveHitConfirmed: boolean;
  attackInstanceId: number;
  lastResolvedAttackId: number;
  bufferedMove: MoveId | null;
  bufferedFramesLeft: number;
  backHoldFrames: number;
  dashFrame: number;
  dashDir: 1 | -1;
  iFrames: number;
  comboCount: number;
  comboHitsTaken: number;
  parriesLanded: number;
  hitFlashFrames: number;
}

export type CombatEventType =
  | 'NONE'
  | 'ROUND_START'
  | 'FIGHT_START'
  | 'MOVE_START'
  | 'HIT'
  | 'LAUNCH'
  | 'GUARD'
  | 'PARRY'
  | 'DASH'
  | 'OVERDRIVE'
  | 'KO'
  | 'TIMEOUT'
  | 'ROUND_WIN'
  | 'MATCH_WIN'
  | 'REMATCH';

export interface CombatEvent {
  type: CombatEventType;
  frame: number;
  actor?: FighterId;
  target?: FighterId;
  move?: MoveId;
  damage?: number;
  comboHits?: number;
  impactX?: number;
  impactY?: number;
  note?: string;
}

export interface MatchState {
  phase: MatchPhase;
  paused: boolean;
  aiEnabled: boolean;
  aiMode: AiMode;
  frame: number;
  round: number;
  roundTimerFrames: number;
  phaseTimerFrames: number;
  hitstopFrames: number;
  nextAttackInstanceId: number;
  p1RoundsWon: number;
  p2RoundsWon: number;
  roundWinner: FighterId | 'DRAW' | null;
  matchWinner: FighterId | null;
  p1: FighterState;
  p2: FighterState;
  lastEvent: CombatEvent;
  events: CombatEvent[];
}
