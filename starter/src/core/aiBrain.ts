import type { AiMode, FighterId, FighterInput, MatchState } from './types';

/**
 * TODO(REQ-07): Evaluate deterministic AI tactical mode (APPROACH, DEFEND, PUNISH, COMBO, OVERDRIVE).
 */
export function evaluateAiMode(_state: MatchState, _side: FighterId = 'P2'): AiMode {
  return 'IDLE';
}

/**
 * TODO(REQ-07): Produce deterministic 60Hz FighterInput for the AI opponent without Math.random().
 */
export function decideAiInput(_state: MatchState, _side: FighterId = 'P2'): FighterInput {
  return {};
}
