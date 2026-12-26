import { STAGE_CONFIG } from './frameData';
import type { FighterId, FighterInput, FighterState, MatchState } from './types';

export function createFighterState(id: FighterId): FighterState {
  const isP1 = id === 'P1';
  return {
    id,
    name: isP1 ? 'VANGUARD-01' : 'NEMESIS-09',
    x: isP1 ? STAGE_CONFIG.p1SpawnX : STAGE_CONFIG.p2SpawnX,
    y: STAGE_CONFIG.groundY,
    vx: 0,
    vy: 0,
    facing: isP1 ? 1 : -1,
    hp: STAGE_CONFIG.maxHp,
    maxHp: STAGE_CONFIG.maxHp,
    meter: 0,
    maxMeter: STAGE_CONFIG.maxMeter,
    state: 'IDLE',
    stateFramesLeft: 0,
    currentMove: null,
    moveFrame: 0,
    movePhase: 'NONE',
    moveHitConfirmed: false,
    attackInstanceId: 0,
    lastResolvedAttackId: 0,
    bufferedMove: null,
    bufferedFramesLeft: 0,
    backHoldFrames: 0,
    dashFrame: 0,
    dashDir: isP1 ? 1 : -1,
    iFrames: 0,
    comboCount: 0,
    comboHitsTaken: 0,
    parriesLanded: 0,
    hitFlashFrames: 0,
  };
}

export function createMatch(options?: { aiEnabled?: boolean }): MatchState {
  return {
    phase: 'TITLE',
    paused: false,
    aiEnabled: options?.aiEnabled ?? false,
    aiMode: 'IDLE',
    frame: 0,
    round: 1,
    roundTimerFrames: STAGE_CONFIG.roundFrames,
    phaseTimerFrames: 0,
    hitstopFrames: 0,
    nextAttackInstanceId: 1,
    p1RoundsWon: 0,
    p2RoundsWon: 0,
    roundWinner: null,
    matchWinner: null,
    p1: createFighterState('P1'),
    p2: createFighterState('P2'),
    lastEvent: { type: 'NONE', frame: 0 },
    events: [],
  };
}

/**
 * TODO(REQ-08): Transition from TITLE into ROUND_INTRO (or directly to FIGHTING when skipIntro=true).
 */
export function startFight(state: MatchState, _skipIntro = false): MatchState {
  return { ...state, events: [] };
}

/**
 * TODO(REQ-08): Toggle PAUSED freeze flag during active match phases.
 */
export function togglePause(state: MatchState): MatchState {
  return { ...state, events: [] };
}

/**
 * TODO(REQ-08): Reset HP, meter, round wins, positions, timers, and transient states with zero residue.
 */
export function resetMatch(state: MatchState, _skipToFighting = false): MatchState {
  return { ...state, events: [] };
}

/**
 * TODO(REQ-01..REQ-08): Advance one deterministic 60Hz frame (dt = 1/60s):
 * - Arena walk/jump/gravity/bounds [-10, 10], auto-facing & body pushbox
 * - 4 frame-data moves (Jab, Heavy, Launcher, Overdrive Special gated at 100 meter)
 * - Single-hit attackInstanceId guard & 4f hitstop freeze
 * - 3-stage hit-confirm cancel chain with 1.0x -> 0.85x -> 0.70x scaling
 * - Directional guard (75% mitigation) & 4f timed parry (0 dmg, +25 meter, 24f attacker stagger)
 * - Dash 8f invulnerability (i-frames)
 * - Best-of-3 rounds (99s clock), KO/timeout resolution & AI integration
 */
export function stepMatch(
  state: MatchState,
  _p1Input: FighterInput = {},
  _p2Input: FighterInput = {}
): MatchState {
  return { ...state, events: [] };
}
