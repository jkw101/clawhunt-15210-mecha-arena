import { decideAiInput, evaluateAiMode } from './aiBrain';
import {
  COMBO_SCALING,
  DASH_IFRAMES,
  DASH_TOTAL_FRAMES,
  FRAME_DATA,
  GUARD_DAMAGE_MULTIPLIER,
  HITSTOP_FRAMES,
  INPUT_BUFFER_FRAMES,
  PARRY_METER_BONUS,
  PARRY_STAGGER_FRAMES,
  PARRY_WINDOW_FRAMES,
  round2,
  STAGE_CONFIG,
} from './frameData';
import type {
  CombatEvent,
  FighterId,
  FighterInput,
  FighterState,
  MatchState,
  MoveId,
} from './types';

function clampStageX(x: number): number {
  return Math.max(STAGE_CONFIG.minX, Math.min(STAGE_CONFIG.maxX, Math.round(x * 10000) / 10000));
}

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

function resetFighterForNextRound(prev: FighterState): FighterState {
  const fresh = createFighterState(prev.id);
  return {
    ...fresh,
    meter: prev.meter,
    parriesLanded: prev.parriesLanded,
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

export function startFight(state: MatchState, skipIntro = false): MatchState {
  const ev: CombatEvent = {
    type: skipIntro ? 'FIGHT_START' : 'ROUND_START',
    frame: state.frame,
  };
  return {
    ...state,
    phase: skipIntro ? 'FIGHTING' : 'ROUND_INTRO',
    paused: false,
    phaseTimerFrames: skipIntro ? 0 : STAGE_CONFIG.roundIntroFrames,
    roundTimerFrames: STAGE_CONFIG.roundFrames,
    lastEvent: ev,
    events: [ev],
  };
}

export function togglePause(state: MatchState): MatchState {
  if (state.phase === 'TITLE' || state.phase === 'MATCH_END') {
    return { ...state, events: [] };
  }
  return {
    ...state,
    paused: !state.paused,
    events: [],
  };
}

export function resetMatch(state: MatchState, skipToFighting = false): MatchState {
  const ev: CombatEvent = { type: 'REMATCH', frame: 0 };
  return {
    phase: skipToFighting ? 'FIGHTING' : 'TITLE',
    paused: false,
    aiEnabled: state.aiEnabled,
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
    lastEvent: ev,
    events: [ev],
  };
}

function getPressedMove(input: FighterInput): MoveId | null {
  if (input.special) return 'special';
  if (input.launcher) return 'launcher';
  if (input.heavy) return 'heavy';
  if (input.jab) return 'jab';
  return null;
}

function captureMoveBuffer(fighter: FighterState, input: FighterInput): void {
  const pressed = getPressedMove(input);
  if (pressed) {
    fighter.bufferedMove = pressed;
    fighter.bufferedFramesLeft = INPUT_BUFFER_FRAMES;
  }
}

function tryStartMove(
  fighter: FighterState,
  moveId: MoveId,
  match: MatchState,
  events: CombatEvent[]
): boolean {
  const spec = FRAME_DATA[moveId];
  if (fighter.meter < spec.meterCost) {
    return false;
  }
  fighter.meter = Math.max(0, round2(fighter.meter - spec.meterCost));
  fighter.state = 'ATTACK';
  fighter.stateFramesLeft = 0;
  fighter.currentMove = moveId;
  fighter.moveFrame = 1;
  fighter.movePhase = 'STARTUP';
  fighter.moveHitConfirmed = false;
  fighter.attackInstanceId = match.nextAttackInstanceId++;
  fighter.backHoldFrames = 0;
  fighter.dashFrame = 0;
  fighter.iFrames = 0;
  fighter.bufferedMove = null;
  fighter.bufferedFramesLeft = 0;
  fighter.vx =
    fighter.facing * (spec.forwardStepX / (spec.startupFrames * STAGE_CONFIG.dt));

  const ev: CombatEvent = {
    type: moveId === 'special' ? 'OVERDRIVE' : 'MOVE_START',
    frame: match.frame,
    actor: fighter.id,
    move: moveId,
  };
  events.push(ev);
  return true;
}

function updateAutoFacing(fighter: FighterState, opponent: FighterState): void {
  const canTurn =
    fighter.y === 0 &&
    (fighter.state === 'IDLE' ||
      fighter.state === 'WALK' ||
      (fighter.state === 'GUARD' && fighter.stateFramesLeft === 0));
  if (!canTurn) return;
  if (opponent.x > fighter.x + 0.001) {
    fighter.facing = 1;
  } else if (opponent.x < fighter.x - 0.001) {
    fighter.facing = -1;
  }
}

function advanceFighterAction(
  fighter: FighterState,
  input: FighterInput,
  match: MatchState,
  events: CombatEvent[]
): void {
  if (fighter.hitFlashFrames > 0) {
    fighter.hitFlashFrames -= 1;
  }

  const directMove = getPressedMove(input);
  const candidateMove =
    directMove ?? (fighter.bufferedFramesLeft > 0 ? fighter.bufferedMove : null);

  // 1. Stun, stagger, parry pose, or airborne launch
  if (
    fighter.state === 'HITSTUN' ||
    fighter.state === 'STAGGER' ||
    fighter.state === 'PARRY'
  ) {
    fighter.backHoldFrames = 0;
    fighter.vx *= 0.78;
    fighter.stateFramesLeft -= 1;
    if (fighter.stateFramesLeft <= 0 && fighter.y === 0) {
      if (fighter.state === 'HITSTUN') {
        fighter.comboHitsTaken = 0;
      }
      fighter.state = 'IDLE';
      fighter.stateFramesLeft = 0;
      fighter.vx = 0;
    } else {
      decayBuffer(fighter);
      return;
    }
  } else if (fighter.state === 'LAUNCHED') {
    fighter.backHoldFrames = 0;
    fighter.vx *= 0.94;
    if (fighter.stateFramesLeft > 0) {
      fighter.stateFramesLeft -= 1;
    }
    decayBuffer(fighter);
    return;
  } else if (fighter.state === 'GUARD' && fighter.stateFramesLeft > 0) {
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const holdingBack = moveDir !== 0 && moveDir === -fighter.facing;
    fighter.backHoldFrames = holdingBack ? fighter.backHoldFrames + 1 : 0;
    fighter.vx *= 0.75;
    fighter.stateFramesLeft -= 1;
    if (fighter.stateFramesLeft <= 0) {
      fighter.state = 'IDLE';
      fighter.vx = 0;
    } else {
      decayBuffer(fighter);
      return;
    }
  }

  // 2. Active Dash progression (8f i-frames on frames 1..8, 4f vulnerable recovery on 9..12)
  if (fighter.state === 'DASH') {
    fighter.dashFrame += 1;
    fighter.backHoldFrames = 0;
    if (fighter.dashFrame <= DASH_IFRAMES) {
      fighter.iFrames = DASH_IFRAMES - fighter.dashFrame + 1;
      fighter.vx = fighter.dashDir * STAGE_CONFIG.dashSpeed;
      decayBuffer(fighter);
      return;
    }
    if (fighter.dashFrame <= DASH_TOTAL_FRAMES) {
      fighter.iFrames = 0;
      fighter.vx *= 0.62;
      decayBuffer(fighter);
      return;
    }
    fighter.state = 'IDLE';
    fighter.dashFrame = 0;
    fighter.iFrames = 0;
    fighter.vx = 0;
  }

  // 3. Active Attack progression & Hit-Confirm Combo Cancel
  if (fighter.state === 'ATTACK' && fighter.currentMove !== null) {
    const curSpec = FRAME_DATA[fighter.currentMove];
    if (
      fighter.moveHitConfirmed &&
      candidateMove !== null &&
      curSpec.canCancelInto.includes(candidateMove)
    ) {
      if (tryStartMove(fighter, candidateMove, match, events)) {
        return;
      }
    }

    fighter.moveFrame += 1;
    if (fighter.moveFrame <= curSpec.startupFrames) {
      fighter.movePhase = 'STARTUP';
      fighter.vx =
        fighter.facing * (curSpec.forwardStepX / (curSpec.startupFrames * STAGE_CONFIG.dt));
      decayBuffer(fighter);
      return;
    }
    if (fighter.moveFrame <= curSpec.startupFrames + curSpec.activeFrames) {
      fighter.movePhase = 'ACTIVE';
      fighter.vx = 0;
      decayBuffer(fighter);
      return;
    }
    if (fighter.moveFrame <= curSpec.totalFrames) {
      fighter.movePhase = 'RECOVERY';
      fighter.vx = 0;
      decayBuffer(fighter);
      return;
    }

    // Move completed -> return to neutral and allow immediate next-frame action
    fighter.currentMove = null;
    fighter.moveFrame = 0;
    fighter.movePhase = 'NONE';
    fighter.moveHitConfirmed = false;
    fighter.state = fighter.y > 0 ? 'JUMP' : 'IDLE';
    fighter.vx = 0;
  }

  // 4. Neutral actionable state (IDLE, WALK, JUMP)
  if (candidateMove !== null && tryStartMove(fighter, candidateMove, match, events)) {
    return;
  }

  if (fighter.y === 0 && input.dash) {
    const dirInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dashDir: 1 | -1 =
      dirInput < 0 ? -1 : dirInput > 0 ? 1 : fighter.facing;
    fighter.state = 'DASH';
    fighter.dashFrame = 1;
    fighter.dashDir = dashDir;
    fighter.iFrames = DASH_IFRAMES;
    fighter.backHoldFrames = 0;
    fighter.vx = dashDir * STAGE_CONFIG.dashSpeed;
    events.push({ type: 'DASH', frame: match.frame, actor: fighter.id });
    decayBuffer(fighter);
    return;
  }

  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const holdingBack = moveDir !== 0 && moveDir === -fighter.facing;

  if (input.jump && fighter.y === 0) {
    fighter.vy = STAGE_CONFIG.jumpVelocity;
    fighter.state = 'JUMP';
    fighter.backHoldFrames = 0;
  } else if (fighter.y === 0) {
    fighter.backHoldFrames = holdingBack ? fighter.backHoldFrames + 1 : 0;
    fighter.state = moveDir !== 0 ? 'WALK' : 'IDLE';
  } else {
    fighter.backHoldFrames = 0;
  }

  const speed = holdingBack ? STAGE_CONFIG.walkSpeed * 0.65 : STAGE_CONFIG.walkSpeed;
  fighter.vx = moveDir * speed;
  decayBuffer(fighter);
}

function decayBuffer(fighter: FighterState): void {
  if (fighter.bufferedFramesLeft > 0) {
    fighter.bufferedFramesLeft -= 1;
    if (fighter.bufferedFramesLeft === 0) {
      fighter.bufferedMove = null;
    }
  }
}

function integratePhysics(fighter: FighterState): void {
  fighter.x = clampStageX(fighter.x + fighter.vx * STAGE_CONFIG.dt);

  if (fighter.y > 0 || fighter.vy > 0) {
    fighter.y += fighter.vy * STAGE_CONFIG.dt;
    fighter.vy -= STAGE_CONFIG.gravity * STAGE_CONFIG.dt;
    if (fighter.y <= STAGE_CONFIG.groundY) {
      fighter.y = STAGE_CONFIG.groundY;
      fighter.vy = 0;
      if (fighter.state === 'JUMP' || fighter.state === 'LAUNCHED') {
        fighter.state = 'IDLE';
        fighter.stateFramesLeft = 0;
        fighter.comboHitsTaken = 0;
      }
    }
  }
}

function resolveBodyPushbox(p1: FighterState, p2: FighterState): void {
  if (p1.iFrames > 0 || p2.iFrames > 0) return;
  if (Math.abs(p1.y - p2.y) >= 1.5) return;

  const dx = p2.x - p1.x;
  const dist = Math.abs(dx);
  if (dist >= STAGE_CONFIG.minBodyDistance) return;

  const sign = dx >= 0 ? 1 : -1;
  const overlap = (STAGE_CONFIG.minBodyDistance - dist) * 0.5;
  p1.x = clampStageX(p1.x - sign * overlap);
  p2.x = clampStageX(p2.x + sign * overlap);

  const afterDist = Math.abs(p2.x - p1.x);
  if (afterDist < STAGE_CONFIG.minBodyDistance) {
    const rest = STAGE_CONFIG.minBodyDistance - afterDist;
    if (p1.x <= STAGE_CONFIG.minX + 0.001) {
      p2.x = clampStageX(p2.x + rest);
    } else if (p2.x >= STAGE_CONFIG.maxX - 0.001) {
      p1.x = clampStageX(p1.x - rest);
    } else if (p2.x <= STAGE_CONFIG.minX + 0.001) {
      p1.x = clampStageX(p1.x + rest);
    } else if (p1.x >= STAGE_CONFIG.maxX - 0.001) {
      p2.x = clampStageX(p2.x - rest);
    }
  }
}

function applyPushbackWithCornerTransfer(
  attacker: FighterState,
  defender: FighterState,
  pushAmount: number
): void {
  const desired = defender.x + attacker.facing * pushAmount;
  const clamped = clampStageX(desired);
  const residual = desired - clamped;
  defender.x = clamped;
  if (Math.abs(residual) > 0.0001) {
    attacker.x = clampStageX(attacker.x - residual * 0.75);
  }
}

function resolveAttackHitbox(
  attacker: FighterState,
  defender: FighterState,
  match: MatchState,
  events: CombatEvent[]
): void {
  if (
    attacker.state !== 'ATTACK' ||
    attacker.currentMove === null ||
    attacker.movePhase !== 'ACTIVE'
  ) {
    return;
  }

  if (defender.lastResolvedAttackId === attacker.attackInstanceId) {
    return;
  }

  if (defender.iFrames > 0) {
    return;
  }

  const spec = FRAME_DATA[attacker.currentMove];
  const forwardDist = (defender.x - attacker.x) * attacker.facing;
  const verticalDist = Math.abs(defender.y - attacker.y);

  if (forwardDist < -0.35 || forwardDist > spec.range || verticalDist > spec.hitHeight) {
    return;
  }

  defender.lastResolvedAttackId = attacker.attackInstanceId;

  const impactX = (attacker.x + defender.x) * 0.5;
  const impactY = Math.max(attacker.y, defender.y) + 1.15;

  const canBlock =
    defender.y === 0 &&
    (defender.state === 'IDLE' ||
      defender.state === 'WALK' ||
      defender.state === 'GUARD') &&
    defender.backHoldFrames >= 1;

  if (canBlock) {
    // Timed Parry (1..4 frames of holding back right before impact)
    if (defender.backHoldFrames <= PARRY_WINDOW_FRAMES) {
      defender.meter = Math.min(
        defender.maxMeter,
        round2(defender.meter + PARRY_METER_BONUS)
      );
      defender.parriesLanded += 1;
      defender.state = 'PARRY';
      defender.stateFramesLeft = 8;
      defender.vx = 0;

      attacker.state = 'STAGGER';
      attacker.stateFramesLeft = PARRY_STAGGER_FRAMES;
      attacker.currentMove = null;
      attacker.moveFrame = 0;
      attacker.movePhase = 'NONE';
      attacker.moveHitConfirmed = false;
      attacker.vx = -attacker.facing * 2.0;

      match.hitstopFrames = Math.max(match.hitstopFrames, HITSTOP_FRAMES);
      events.push({
        type: 'PARRY',
        frame: match.frame,
        actor: defender.id,
        target: attacker.id,
        move: spec.id,
        damage: 0,
        impactX,
        impactY,
      });
      return;
    }

    // Sustained Directional Guard (75% damage reduction, 25% chip, no launch)
    const chipDamage = round2(spec.damage * GUARD_DAMAGE_MULTIPLIER);
    defender.hp = Math.max(0, round2(defender.hp - chipDamage));
    defender.state = 'GUARD';
    defender.stateFramesLeft = spec.blockstunFrames;
    defender.vy = 0;
    defender.vx = attacker.facing * 2.4;
    applyPushbackWithCornerTransfer(attacker, defender, spec.guardPushbackX * 0.45);

    attacker.meter = Math.min(
      attacker.maxMeter,
      round2(attacker.meter + spec.meterGainOnGuard)
    );
    defender.meter = Math.min(defender.maxMeter, round2(defender.meter + 5));
    match.hitstopFrames = Math.max(match.hitstopFrames, 2);

    events.push({
      type: 'GUARD',
      frame: match.frame,
      actor: defender.id,
      target: attacker.id,
      move: spec.id,
      damage: chipDamage,
      impactX,
      impactY,
    });
    return;
  }

  // Clean Unblocked Hit with 3-stage Combo Damage Scaling (1.0x -> 0.85x -> 0.70x)
  const scaleIdx = Math.min(COMBO_SCALING.length - 1, defender.comboHitsTaken);
  const scale = COMBO_SCALING[scaleIdx];
  const damage = round2(spec.damage * scale);

  defender.hp = Math.max(0, round2(defender.hp - damage));
  defender.comboHitsTaken += 1;
  defender.hitFlashFrames = 6;
  defender.backHoldFrames = 0;

  // Interrupt any interrupted startup/active move on the hit target
  defender.currentMove = null;
  defender.moveFrame = 0;
  defender.movePhase = 'NONE';
  defender.moveHitConfirmed = false;

  attacker.comboCount = defender.comboHitsTaken;
  attacker.moveHitConfirmed = true;
  attacker.meter = Math.min(
    attacker.maxMeter,
    round2(attacker.meter + spec.meterGainOnHit)
  );
  defender.meter = Math.min(
    defender.maxMeter,
    round2(defender.meter + spec.defenderMeterGainOnHit)
  );

  applyPushbackWithCornerTransfer(attacker, defender, spec.knockbackX * 0.4);
  defender.vx = attacker.facing * spec.knockbackX * 2.2;

  if (spec.launchVy > 0) {
    defender.vy = spec.launchVy;
    defender.state = 'LAUNCHED';
    defender.stateFramesLeft = spec.hitstunFrames;
  } else {
    defender.state = defender.y > 0 ? 'LAUNCHED' : 'HITSTUN';
    defender.stateFramesLeft = spec.hitstunFrames;
  }

  match.hitstopFrames = Math.max(match.hitstopFrames, HITSTOP_FRAMES);
  events.push({
    type: spec.launchVy > 0 ? 'LAUNCH' : 'HIT',
    frame: match.frame,
    actor: attacker.id,
    target: defender.id,
    move: spec.id,
    damage,
    comboHits: attacker.comboCount,
    impactX,
    impactY,
  });
}

function finalizeLatestEvent(match: MatchState, events: CombatEvent[]): MatchState {
  if (events.length > 0) {
    match.lastEvent = events[events.length - 1];
  }
  match.events = events;
  return match;
}

export function stepMatch(
  state: MatchState,
  p1Input: FighterInput = {},
  p2Input: FighterInput = {}
): MatchState {
  if (state.paused || state.phase === 'TITLE' || state.phase === 'MATCH_END') {
    return { ...state, events: [] };
  }

  const p1: FighterState = { ...state.p1 };
  const p2: FighterState = { ...state.p2 };
  const events: CombatEvent[] = [];

  const next: MatchState = {
    ...state,
    frame: state.frame + 1,
    p1,
    p2,
    events,
  };

  if (next.phase === 'ROUND_INTRO') {
    next.phaseTimerFrames -= 1;
    if (next.phaseTimerFrames <= 0) {
      next.phase = 'FIGHTING';
      next.phaseTimerFrames = 0;
      events.push({ type: 'FIGHT_START', frame: next.frame });
    }
    return finalizeLatestEvent(next, events);
  }

  if (next.phase === 'ROUND_END') {
    next.phaseTimerFrames -= 1;
    if (next.phaseTimerFrames <= 0) {
      if (
        next.p1RoundsWon >= STAGE_CONFIG.roundsToWin ||
        next.p2RoundsWon >= STAGE_CONFIG.roundsToWin
      ) {
        const winner: FighterId =
          next.p1RoundsWon >= STAGE_CONFIG.roundsToWin ? 'P1' : 'P2';
        next.matchWinner = winner;
        next.phase = 'MATCH_END';
        next.phaseTimerFrames = 0;
        if (winner === 'P1') {
          p1.state = 'VICTORY';
        } else {
          p2.state = 'VICTORY';
        }
        events.push({ type: 'MATCH_WIN', frame: next.frame, actor: winner });
      } else {
        next.round += 1;
        next.roundWinner = null;
        next.roundTimerFrames = STAGE_CONFIG.roundFrames;
        next.hitstopFrames = 0;
        next.p1 = resetFighterForNextRound(p1);
        next.p2 = resetFighterForNextRound(p2);
        next.phase = 'ROUND_INTRO';
        next.phaseTimerFrames = STAGE_CONFIG.roundIntroFrames;
        events.push({ type: 'ROUND_START', frame: next.frame });
      }
    }
    return finalizeLatestEvent(next, events);
  }

  // FIGHTING phase
  const hasExplicitP2Input = Object.keys(p2Input).length > 0;
  let effectiveP2Input = p2Input;
  if (next.aiEnabled && !hasExplicitP2Input) {
    next.aiMode = evaluateAiMode(next, 'P2');
    effectiveP2Input = decideAiInput(next, 'P2');
  }

  // Always capture cancel button presses even during hitstop freeze
  captureMoveBuffer(p1, p1Input);
  captureMoveBuffer(p2, effectiveP2Input);

  if (next.hitstopFrames > 0) {
    next.hitstopFrames -= 1;
    if (p1.hitFlashFrames > 0) p1.hitFlashFrames -= 1;
    if (p2.hitFlashFrames > 0) p2.hitFlashFrames -= 1;
    return finalizeLatestEvent(next, events);
  }

  updateAutoFacing(p1, p2);
  updateAutoFacing(p2, p1);

  advanceFighterAction(p1, p1Input, next, events);
  advanceFighterAction(p2, effectiveP2Input, next, events);

  integratePhysics(p1);
  integratePhysics(p2);
  resolveBodyPushbox(p1, p2);

  if (p2.comboHitsTaken === 0 && p2.state !== 'HITSTUN' && p2.state !== 'LAUNCHED') {
    p1.comboCount = 0;
  }
  if (p1.comboHitsTaken === 0 && p1.state !== 'HITSTUN' && p1.state !== 'LAUNCHED') {
    p2.comboCount = 0;
  }

  resolveAttackHitbox(p1, p2, next, events);
  resolveAttackHitbox(p2, p1, next, events);
  resolveBodyPushbox(p1, p2);

  // Check KO resolution
  if (p1.hp <= 0 || p2.hp <= 0) {
    let winner: FighterId | 'DRAW' = 'DRAW';
    if (p2.hp <= 0 && p1.hp > 0) {
      winner = 'P1';
      p2.state = 'KO';
      p2.currentMove = null;
      next.p1RoundsWon += 1;
    } else if (p1.hp <= 0 && p2.hp > 0) {
      winner = 'P2';
      p1.state = 'KO';
      p1.currentMove = null;
      next.p2RoundsWon += 1;
    } else {
      p1.state = 'KO';
      p2.state = 'KO';
    }
    next.roundWinner = winner;
    next.phase = 'ROUND_END';
    next.phaseTimerFrames = STAGE_CONFIG.roundEndFrames;
    next.hitstopFrames = 0;
    events.push({
      type: 'KO',
      frame: next.frame,
      actor: winner === 'DRAW' ? undefined : winner,
    });
    return finalizeLatestEvent(next, events);
  }

  // Decrement 99-second (5940f) round timer
  next.roundTimerFrames = Math.max(0, next.roundTimerFrames - 1);
  if (next.roundTimerFrames === 0) {
    let winner: FighterId | 'DRAW' = 'DRAW';
    if (p1.hp > p2.hp) {
      winner = 'P1';
      next.p1RoundsWon += 1;
    } else if (p2.hp > p1.hp) {
      winner = 'P2';
      next.p2RoundsWon += 1;
    }
    next.roundWinner = winner;
    next.phase = 'ROUND_END';
    next.phaseTimerFrames = STAGE_CONFIG.roundEndFrames;
    events.push({
      type: 'TIMEOUT',
      frame: next.frame,
      actor: winner === 'DRAW' ? undefined : winner,
    });
  }

  return finalizeLatestEvent(next, events);
}
