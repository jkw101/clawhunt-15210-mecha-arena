import { FRAME_DATA } from './frameData';
import type { AiMode, FighterId, FighterInput, FighterState, MatchState } from './types';

function backInput(self: FighterState): FighterInput {
  return self.facing === 1 ? { left: true } : { right: true };
}

function forwardInput(self: FighterState): FighterInput {
  return self.facing === 1 ? { right: true } : { left: true };
}

export function evaluateAiMode(state: MatchState, side: FighterId = 'P2'): AiMode {
  if (state.phase !== 'FIGHTING' || state.paused) {
    return 'IDLE';
  }

  const self = side === 'P1' ? state.p1 : state.p2;
  const opp = side === 'P1' ? state.p2 : state.p1;
  const dist = Math.abs(opp.x - self.x);

  // 1. Hit-confirm combo cancel chain (Jab -> Heavy -> Special/Launcher)
  if (self.state === 'ATTACK' && self.currentMove && self.moveHitConfirmed) {
    const canCancel = FRAME_DATA[self.currentMove].canCancelInto;
    if (canCancel.length > 0) {
      return 'COMBO';
    }
  }

  const selfActionable =
    self.y === 0 &&
    (self.state === 'IDLE' || self.state === 'WALK' || self.state === 'GUARD');

  // 2. Overdrive Special when full meter and within lance reach
  if (
    selfActionable &&
    self.meter >= FRAME_DATA.special.meterCost &&
    dist <= FRAME_DATA.special.range - 0.15 &&
    opp.iFrames === 0
  ) {
    return 'OVERDRIVE';
  }

  // 3. Defend (directional guard / timed parry) against imminent close-range attack
  if (
    selfActionable &&
    opp.state === 'ATTACK' &&
    opp.currentMove !== null &&
    (opp.movePhase === 'STARTUP' || opp.movePhase === 'ACTIVE')
  ) {
    const oppSpec = FRAME_DATA[opp.currentMove];
    if (dist <= oppSpec.range + 0.55) {
      return 'DEFEND';
    }
  }

  // 4. Punish staggered or whiff-recovering opponent
  if (
    selfActionable &&
    dist <= FRAME_DATA.heavy.range &&
    (opp.state === 'STAGGER' ||
      (opp.state === 'ATTACK' && opp.movePhase === 'RECOVERY'))
  ) {
    return 'PUNISH';
  }

  // 5. Approach when outside neutral striking range
  if (dist > 2.05) {
    return 'APPROACH';
  }

  return 'IDLE';
}

export function decideAiInput(state: MatchState, side: FighterId = 'P2'): FighterInput {
  const mode = evaluateAiMode(state, side);
  const self = side === 'P1' ? state.p1 : state.p2;
  const opp = side === 'P1' ? state.p2 : state.p1;
  const dist = Math.abs(opp.x - self.x);

  switch (mode) {
    case 'COMBO': {
      if (self.currentMove === 'jab') {
        return { heavy: true };
      }
      if (self.currentMove === 'heavy') {
        if (self.meter >= FRAME_DATA.special.meterCost) {
          return { special: true };
        }
        return { launcher: true };
      }
      return {};
    }

    case 'OVERDRIVE':
      return { special: true };

    case 'DEFEND':
      return backInput(self);

    case 'PUNISH': {
      if (dist <= FRAME_DATA.jab.range - 0.25) {
        return { jab: true };
      }
      return { heavy: true };
    }

    case 'APPROACH': {
      const fwd = forwardInput(self);
      // Deterministic dash burst at long distance every 48 frames
      if (dist > 5.0 && self.y === 0 && state.frame % 48 === 0) {
        return { ...fwd, dash: true };
      }
      return fwd;
    }

    case 'IDLE':
    default: {
      if (state.phase !== 'FIGHTING' || state.paused) {
        return {};
      }
      // Close-range deterministic pressure cadence leaving fair skill windows for P1
      const phaseSlot = state.frame % 36;
      if (phaseSlot === 0 && dist <= FRAME_DATA.jab.range) {
        return { jab: true };
      }
      if (phaseSlot === 18 && dist <= FRAME_DATA.heavy.range) {
        return { heavy: true };
      }
      if (phaseSlot === 28 && dist <= FRAME_DATA.launcher.range && opp.state === 'GUARD') {
        return { launcher: true };
      }
      if (dist > 1.55) {
        return forwardInput(self);
      }
      return {};
    }
  }
}
