import { describe, expect, it } from 'vitest';
import {
  COMBO_SCALING,
  DASH_IFRAMES,
  FRAME_DATA,
  HITSTOP_FRAMES,
  PARRY_WINDOW_FRAMES,
  STAGE_CONFIG,
} from '@target-core/frameData';
import {
  createMatch,
  resetMatch,
  startFight,
  stepMatch,
  togglePause,
} from '@target-core/combatCore';
import { decideAiInput, evaluateAiMode } from '@target-core/aiBrain';
import type { FighterInput, MatchState } from '@target-core/types';

function enterFighting(aiEnabled = false): MatchState {
  let s = startFight(createMatch({ aiEnabled }), true);
  let guard = 0;
  while (s.phase === 'ROUND_INTRO' && guard < 180) {
    s = stepMatch(s, {}, {});
    guard += 1;
  }
  return s;
}

function positionClose(state: MatchState, p1X = -0.7, p2X = 0.7): MatchState {
  return {
    ...state,
    p1: { ...state.p1, x: p1X, y: 0, vx: 0, vy: 0, facing: 1 },
    p2: { ...state.p2, x: p2X, y: 0, vx: 0, vy: 0, facing: -1 },
  };
}

function stepN(
  state: MatchState,
  count: number,
  p1Input: FighterInput = {},
  p2Input: FighterInput = {}
): MatchState {
  let s = state;
  for (let i = 0; i < count; i++) {
    s = stepMatch(s, p1Input, p2Input);
  }
  return s;
}

describe('Mecha Arena — 60Hz Deterministic Verifier Suite (22 Tests)', () => {
  it('[Smoke] T-01: exports core API and initializes TITLE MatchState with 100 HP & 0 meter', () => {
    expect(typeof createMatch).toBe('function');
    expect(typeof startFight).toBe('function');
    expect(typeof stepMatch).toBe('function');
    expect(typeof resetMatch).toBe('function');
    expect(typeof togglePause).toBe('function');
    expect(typeof decideAiInput).toBe('function');
    expect(typeof evaluateAiMode).toBe('function');

    const m = createMatch();
    expect(m.phase).toBe('TITLE');
    expect(m.p1.hp).toBe(100);
    expect(m.p2.hp).toBe(100);
    expect(m.p1.maxHp).toBe(100);
    expect(m.p2.maxHp).toBe(100);
    expect(m.p1.meter).toBe(0);
    expect(m.p2.meter).toBe(0);
    expect(m.p1.x).toBeGreaterThanOrEqual(-10);
    expect(m.p1.x).toBeLessThan(0);
    expect(m.p2.x).toBeLessThanOrEqual(10);
    expect(m.p2.x).toBeGreaterThan(0);
    expect(m.p1.y).toBe(0);
    expect(m.p2.y).toBe(0);
  });

  it('[Smoke] T-02: defines STAGE_CONFIG [-10, 10] / 60Hz gravity=30 and 4-move FRAME_DATA table', () => {
    expect(STAGE_CONFIG.minX).toBe(-10);
    expect(STAGE_CONFIG.maxX).toBe(10);
    expect(STAGE_CONFIG.groundY).toBe(0);
    expect(STAGE_CONFIG.gravity).toBe(30);
    expect(STAGE_CONFIG.dt).toBeCloseTo(1 / 60, 6);
    expect(STAGE_CONFIG.roundSeconds).toBe(99);
    expect(STAGE_CONFIG.roundsToWin).toBe(2);
    expect(PARRY_WINDOW_FRAMES).toBe(4);
    expect(DASH_IFRAMES).toBe(8);
    expect(HITSTOP_FRAMES).toBe(4);
    expect(COMBO_SCALING).toEqual([1.0, 0.85, 0.7]);

    for (const key of ['jab', 'heavy', 'launcher', 'special'] as const) {
      const m = FRAME_DATA[key];
      expect(m).toBeDefined();
      expect(m.startupFrames).toBeGreaterThan(0);
      expect(m.activeFrames).toBeGreaterThan(0);
      expect(m.recoveryFrames).toBeGreaterThan(0);
      expect(m.damage).toBeGreaterThan(0);
    }
    expect(FRAME_DATA.special.meterCost).toBe(100);
  });

  it('[Combat] T-03 (REQ-01): clamps horizontal walk to [-10, 10] and flips auto-facing on cross-up', () => {
    let s = enterFighting(false);
    expect(s.phase).toBe('FIGHTING');

    s = stepN(s, 140, { left: true }, { right: true });
    expect(s.p1.x).toBe(-10);
    expect(s.p2.x).toBe(10);

    // Cross positions and verify automatic facing update
    s = {
      ...s,
      p1: { ...s.p1, x: 3.0, y: 0, facing: 1 },
      p2: { ...s.p2, x: -3.0, y: 0, facing: -1 },
    };
    s = stepMatch(s, {}, {});
    expect(s.p1.facing).toBe(-1);
    expect(s.p2.facing).toBe(1);
  });

  it('[Combat] T-04 (REQ-01): applies jump impulse and 30 m/s^2 gravity landing cleanly at y = 0', () => {
    let s = enterFighting(false);
    expect(s.phase).toBe('FIGHTING');

    s = stepMatch(s, { jump: true }, {});
    expect(s.p1.y).toBeGreaterThan(0);
    expect(s.p1.vy).toBeGreaterThan(0);

    let apex = s.p1.y;
    for (let i = 0; i < 75; i++) {
      s = stepMatch(s, {}, {});
      if (s.p1.y > apex) apex = s.p1.y;
      if (s.p1.y === 0 && i > 5) break;
    }
    expect(apex).toBeGreaterThan(1.8);
    expect(s.p1.y).toBe(0);
    expect(s.p1.vy).toBe(0);
  });

  it('[Combat] T-05 (REQ-02): Jab (J) enforces 4f startup / 3f active / 7f recovery and deals 8 damage', () => {
    // Whiff lifecycle at spawn range (-4 vs +4)
    let whiff = enterFighting(false);
    expect(whiff.phase).toBe('FIGHTING');

    whiff = stepMatch(whiff, { jab: true }, {});
    expect(whiff.p1.currentMove).toBe('jab');
    expect(whiff.p1.movePhase).toBe('STARTUP');
    expect(whiff.p1.moveFrame).toBe(1);

    whiff = stepN(whiff, 3); // frame 4
    expect(whiff.p1.movePhase).toBe('STARTUP');
    expect(whiff.p1.moveFrame).toBe(4);

    whiff = stepMatch(whiff); // frame 5 -> active
    expect(whiff.p1.movePhase).toBe('ACTIVE');
    whiff = stepN(whiff, 2); // frame 7 -> last active
    expect(whiff.p1.movePhase).toBe('ACTIVE');

    whiff = stepMatch(whiff); // frame 8 -> recovery
    expect(whiff.p1.movePhase).toBe('RECOVERY');
    whiff = stepN(whiff, 6); // frame 14 -> last recovery
    expect(whiff.p1.movePhase).toBe('RECOVERY');

    whiff = stepMatch(whiff); // frame 15 -> idle
    expect(whiff.p1.currentMove).toBeNull();
    expect(whiff.p1.state).toBe('IDLE');

    // Close-range hit check
    let hit = positionClose(enterFighting(false));
    hit = stepMatch(hit, { jab: true }, {});
    hit = stepN(hit, 3); // frames 2..4 startup: must not deal damage yet
    expect(hit.p2.hp).toBe(100);

    hit = stepMatch(hit); // frame 5 active: connects for 8 damage
    expect(hit.p2.hp).toBe(92);
    expect(hit.p1.meter).toBeGreaterThan(0);
  });

  it('[Combat] T-06 (REQ-02): Heavy (K) enforces 10f startup / 4f active / 14f recovery and deals 18 damage', () => {
    let whiff = enterFighting(false);
    whiff = stepMatch(whiff, { heavy: true }, {});
    expect(whiff.p1.currentMove).toBe('heavy');
    whiff = stepN(whiff, 9); // frame 10
    expect(whiff.p1.movePhase).toBe('STARTUP');
    whiff = stepMatch(whiff); // frame 11
    expect(whiff.p1.movePhase).toBe('ACTIVE');
    whiff = stepN(whiff, 3); // frame 14
    expect(whiff.p1.movePhase).toBe('ACTIVE');
    whiff = stepMatch(whiff); // frame 15
    expect(whiff.p1.movePhase).toBe('RECOVERY');
    whiff = stepN(whiff, 13); // frame 28
    expect(whiff.p1.movePhase).toBe('RECOVERY');
    whiff = stepMatch(whiff); // frame 29 -> idle
    expect(whiff.p1.currentMove).toBeNull();

    let hit = positionClose(enterFighting(false));
    hit = stepMatch(hit, { heavy: true }, {});
    hit = stepN(hit, 9); // end of 10f startup
    expect(hit.p2.hp).toBe(100);
    hit = stepMatch(hit); // frame 11 active
    expect(hit.p2.hp).toBe(82);
    expect(hit.p2.state).toBe('HITSTUN');
  });

  it('[Combat] T-07 (REQ-02): Launcher (L) enforces 8f startup / 4f active / 12f recovery, 12 dmg & airborne launch', () => {
    let whiff = enterFighting(false);
    whiff = stepMatch(whiff, { launcher: true }, {});
    expect(whiff.p1.currentMove).toBe('launcher');
    whiff = stepN(whiff, 7); // frame 8
    expect(whiff.p1.movePhase).toBe('STARTUP');
    whiff = stepMatch(whiff); // frame 9
    expect(whiff.p1.movePhase).toBe('ACTIVE');
    whiff = stepN(whiff, 3); // frame 12
    expect(whiff.p1.movePhase).toBe('ACTIVE');
    whiff = stepMatch(whiff); // frame 13
    expect(whiff.p1.movePhase).toBe('RECOVERY');
    whiff = stepN(whiff, 11); // frame 24
    expect(whiff.p1.movePhase).toBe('RECOVERY');
    whiff = stepMatch(whiff); // frame 25
    expect(whiff.p1.currentMove).toBeNull();

    let hit = positionClose(enterFighting(false));
    hit = stepMatch(hit, { launcher: true }, {});
    hit = stepN(hit, 7); // frame 8 startup
    expect(hit.p2.hp).toBe(100);
    hit = stepMatch(hit); // frame 9 active -> launch
    expect(hit.p2.hp).toBe(88);
    expect(hit.p2.vy).toBeGreaterThan(8);

    // Step past 4f hitstop and confirm airborne displacement
    hit = stepN(hit, 6);
    expect(hit.p2.y).toBeGreaterThan(0.2);
  });

  it('[Combat] T-08 (REQ-02): Overdrive Special (U) enforces 12f/6f/16f, deals 32 dmg & consumes 100 meter', () => {
    let whiff = enterFighting(false);
    whiff = {
      ...whiff,
      p1: { ...whiff.p1, x: -6, meter: 100 },
      p2: { ...whiff.p2, x: 6 },
    };
    whiff = stepMatch(whiff, { special: true }, {});
    expect(whiff.p1.currentMove).toBe('special');
    expect(whiff.p1.meter).toBe(0);
    whiff = stepN(whiff, 11); // frame 12
    expect(whiff.p1.movePhase).toBe('STARTUP');
    whiff = stepMatch(whiff); // frame 13
    expect(whiff.p1.movePhase).toBe('ACTIVE');
    whiff = stepN(whiff, 5); // frame 18
    expect(whiff.p1.movePhase).toBe('ACTIVE');
    whiff = stepMatch(whiff); // frame 19
    expect(whiff.p1.movePhase).toBe('RECOVERY');
    whiff = stepN(whiff, 15); // frame 34
    expect(whiff.p1.movePhase).toBe('RECOVERY');
    whiff = stepMatch(whiff); // frame 35
    expect(whiff.p1.currentMove).toBeNull();

    let hit = positionClose(enterFighting(false), -0.8, 1.0);
    hit = { ...hit, p1: { ...hit.p1, meter: 100 } };
    hit = stepMatch(hit, { special: true }, {});
    hit = stepN(hit, 11); // frame 12 startup
    expect(hit.p2.hp).toBe(100);
    hit = stepMatch(hit); // frame 13 active -> 32 dmg
    expect(hit.p2.hp).toBe(68);
    expect(hit.p1.meter).toBe(0);
  });

  it('[Combat] T-09 (REQ-02 / Anti-M3): rejects Overdrive Special when meter < 100', () => {
    for (const insufficientMeter of [0, 50, 99]) {
      let s = positionClose(enterFighting(false));
      expect(s.phase).toBe('FIGHTING');
      s = { ...s, p1: { ...s.p1, meter: insufficientMeter } };
      s = stepMatch(s, { special: true }, {});
      expect(s.p1.currentMove).toBeNull();
      s = stepN(s, 18);
      expect(s.p2.hp).toBe(100);
      expect(s.p1.meter).toBe(insufficientMeter);
    }

    let ready = positionClose(enterFighting(false));
    ready = { ...ready, p1: { ...ready.p1, meter: 100 } };
    ready = stepMatch(ready, { special: true }, {});
    expect(ready.p1.currentMove).toBe('special');
    expect(ready.p1.meter).toBe(0);
  });

  it('[Combat] T-10 (REQ-03 / Anti-M1): enforces single-hit deduplication across multi-frame active windows', () => {
    // Heavy has 4 active frames
    let h = positionClose(enterFighting(false), -0.55, 0.55);
    h = stepMatch(h, { heavy: true }, {});
    h = stepN(h, 40);
    expect(h.p2.hp).toBe(82);

    // Special has 6 active frames
    let sp = positionClose(enterFighting(false), -0.6, 0.6);
    sp = { ...sp, p1: { ...sp.p1, meter: 100 } };
    sp = stepMatch(sp, { special: true }, {});
    sp = stepN(sp, 45);
    expect(sp.p2.hp).toBe(68);
  });

  it('[Combat] T-11 (REQ-03): applies exact 4f Hitstop freeze on clean hit before resuming action frames', () => {
    let s = positionClose(enterFighting(false));
    s = stepMatch(s, { jab: true }, {});
    s = stepN(s, 4); // frame 5 active impact!
    expect(s.p2.hp).toBe(92);
    expect(s.hitstopFrames).toBe(4);

    const frozenMoveFrame = s.p1.moveFrame;
    const frozenTimer = s.roundTimerFrames;

    for (let expectedLeft = 3; expectedLeft >= 0; expectedLeft--) {
      s = stepMatch(s, {}, {});
      expect(s.hitstopFrames).toBe(expectedLeft);
      expect(s.p1.moveFrame).toBe(frozenMoveFrame);
      expect(s.roundTimerFrames).toBe(frozenTimer);
    }

    // Next tick after 4f hitstop must advance moveFrame and round clock
    s = stepMatch(s, {}, {});
    expect(s.p1.moveFrame).toBe(frozenMoveFrame + 1);
    expect(s.roundTimerFrames).toBe(frozenTimer - 1);
  });

  it('[Combat] T-12 (REQ-04): allows hit-confirm cancel chain Jab -> Heavy -> Launcher and blocks whiff cancel', () => {
    // Whiffed jab cannot cancel into heavy
    let whiff = enterFighting(false); // -4 vs +4 out of range
    whiff = stepMatch(whiff, { jab: true }, {});
    whiff = stepN(whiff, 6); // frame 7 active
    whiff = stepMatch(whiff, { heavy: true }, {}); // frame 8 recovery attempt
    expect(whiff.p1.currentMove).toBe('jab');

    // Hit-confirmed Jab -> Heavy -> Launcher
    let s = positionClose(enterFighting(false), -0.7, 0.7);
    s = stepMatch(s, { jab: true }, {});
    s = stepN(s, 4); // frame 5 hit -> hitstop=4
    expect(s.p2.hp).toBe(92);
    s = stepN(s, 4); // drain 4f hitstop

    // Cancel Jab into Heavy
    s = stepMatch(s, { heavy: true }, {});
    expect(s.p1.currentMove).toBe('heavy');
    expect(s.p1.moveFrame).toBe(1);

    s = stepN(s, 10); // frame 11 of heavy hits!
    expect(s.hitstopFrames).toBe(4);
    s = stepN(s, 4); // drain 4f hitstop

    // Cancel Heavy into Launcher
    s = stepMatch(s, { launcher: true }, {});
    expect(s.p1.currentMove).toBe('launcher');
    expect(s.p1.moveFrame).toBe(1);

    s = stepN(s, 8); // frame 9 of launcher hits!
    expect(s.p1.comboCount).toBe(3);
    s = stepN(s, 6); // past hitstop -> P2 airborne
    expect(s.p2.y).toBeGreaterThan(0.15);
  });

  it('[Combat] T-13 (REQ-04): scales 3-hit combo damage by 1.0x -> 0.85x -> 0.70x and resets after neutral recovery', () => {
    let s = positionClose(enterFighting(false), -0.7, 0.7);
    // Start at 80 meter so Jab (+15) + Heavy (+22) fills meter to 100 for 3rd-hit Special!
    s = { ...s, p1: { ...s.p1, meter: 80 } };

    // Hit 1: Jab = 8 * 1.0 = 8 (HP: 92)
    s = stepMatch(s, { jab: true }, {});
    s = stepN(s, 4);
    expect(s.p2.hp).toBeCloseTo(92, 1);
    s = stepN(s, 4); // hitstop

    // Hit 2: Heavy = 18 * 0.85 = 15.3 (HP: 76.7)
    s = stepMatch(s, { heavy: true }, {});
    s = stepN(s, 10);
    expect(s.p2.hp).toBeCloseTo(76.7, 1);
    expect(s.p1.meter).toBe(100);
    s = stepN(s, 4); // hitstop

    // Hit 3: Overdrive Special = 32 * 0.70 = 22.4 (HP: 54.3)
    s = stepMatch(s, { special: true }, {});
    expect(s.p1.currentMove).toBe('special');
    s = stepN(s, 12);
    expect(s.p2.hp).toBeCloseTo(54.3, 1);

    // Let P2 recover completely to grounded neutral IDLE
    s = stepN(s, 80);
    expect(s.p2.y).toBe(0);
    expect(s.p2.state).toBe('IDLE');

    // Reposition close and confirm combo scaling reset back to 1.0x (8 dmg)
    const hpBefore = s.p2.hp;
    s = positionClose(s, -0.7, 0.7);
    s = stepMatch(s, { jab: true }, {});
    s = stepN(s, 4);
    expect(hpBefore - s.p2.hp).toBeCloseTo(8, 1);
    expect(s.p1.comboCount).toBe(1);
  });

  it('[Combat] T-14 (REQ-05): directional guard (>4f back-hold) reduces damage by 75% and applies pushback', () => {
    let s = positionClose(enterFighting(false), -0.7, 0.7);
    // P2 faces -1 (left), so holding right is holding back. Hold for 6 frames (> 4f parry window).
    s = stepN(s, 6, {}, { right: true });

    const p2StartX = s.p2.x;
    s = stepMatch(s, { launcher: true }, { right: true });
    s = stepN(s, 8, {}, { right: true }); // frame 9 active impact on guarding P2

    // Launcher base 12 dmg * 0.25 = 3 dmg -> HP = 97, no vertical launch, pushed right
    expect(s.p2.hp).toBeCloseTo(97, 1);
    expect(s.p2.state).toBe('GUARD');
    expect(s.p2.y).toBe(0);
    expect(s.p2.vy).toBe(0);

    s = stepN(s, 6, {}, { right: true });
    expect(s.p2.x).toBeGreaterThan(p2StartX);
  });

  it('[Combat] T-15 (REQ-05): timed Parry (<=4f back-hold) takes 0 dmg, grants +25 meter & staggers attacker 24f', () => {
    let s = positionClose(enterFighting(false), -0.7, 0.7);
    // P2 initiates Heavy (10f startup -> active on tick 11)
    s = stepMatch(s, {}, { heavy: true });
    // Ticks 2..8 (7 ticks): P1 stays neutral
    s = stepN(s, 7, {}, {});
    expect(s.p1.backHoldFrames).toBe(0);

    // Ticks 9..11 (3 ticks <= 4f parry window): P1 holds back (left)
    s = stepN(s, 3, { left: true }, {});

    expect(s.p1.hp).toBe(100);
    expect(s.p1.meter).toBe(25);
    expect(s.p1.parriesLanded).toBe(1);
    expect(s.p2.state).toBe('STAGGER');
    expect(s.p2.stateFramesLeft).toBe(24);
    expect(s.p2.currentMove).toBeNull();
  });

  it('[Combat] T-16 (REQ-05 / Anti-M2): rejects parry when holding back >=5f early or holding forward', () => {
    // Early back-hold (7 frames before impact) -> standard guard (chip damage, no parry, no stagger)
    let early = positionClose(enterFighting(false), -0.7, 0.7);
    early = stepMatch(early, {}, { heavy: true }); // tick 1
    early = stepN(early, 3, {}, {}); // ticks 2..4 neutral
    early = stepN(early, 7, { left: true }, {}); // ticks 5..11 (7f back-hold > 4f)

    expect(early.p1.parriesLanded).toBe(0);
    expect(early.p1.hp).toBeCloseTo(95.5, 1); // 18 * 0.25 = 4.5 chip
    expect(early.p2.state).not.toBe('STAGGER');

    // Holding forward ({ right: true } for P1) -> full unguarded hit
    let forward = positionClose(enterFighting(false), -0.7, 0.7);
    forward = stepMatch(forward, {}, { heavy: true });
    forward = stepN(forward, 7, {}, {});
    forward = stepN(forward, 3, { right: true }, {});
    expect(forward.p1.parriesLanded).toBe(0);
    expect(forward.p1.hp).toBe(82);
  });

  it('[Combat] T-17 (REQ-06): tactical Dash grants 8f invulnerability then becomes vulnerable on frame 9+', () => {
    // 1) Immune during dash frames 1..8
    let safe = positionClose(enterFighting(false), -0.8, 0.8);
    safe = stepMatch(safe, {}, { jab: true }); // tick 1: P2 jab frame 1 (active on ticks 5,6,7)
    safe = stepMatch(safe, { dash: true, left: true }, {}); // tick 2: P1 dash frame 1 (iFrames=8)
    expect(safe.p1.iFrames).toBe(8);
    safe = stepN(safe, 6); // ticks 3..8 -> P1 dash frames 2..7 (all iFrames > 0 through P2's active 5..7)
    expect(safe.p1.hp).toBe(100);

    // 2) Vulnerable on dash recovery frame 9+
    let punish = positionClose(enterFighting(false), -1.8, 0.8);
    // P1 dashes right toward P2 on tick 1 (dash frames 1..8 immune, frame 9 at tick 9 has iFrames === 0)
    punish = stepMatch(punish, { dash: true, right: true }, {}); // tick 1 (dashFrame 1)
    punish = stepN(punish, 3); // ticks 2..4 (dashFrame 4)
    // On tick 5 (dashFrame 5), P2 starts Jab (frames 1..4 startup on ticks 5..8, active frame 5 on tick 9!)
    punish = stepMatch(punish, {}, { jab: true }); // tick 5 (dashFrame 5)
    punish = stepN(punish, 3); // ticks 6..8 (dashFrame 8, iFrames === 1)
    expect(punish.p1.iFrames).toBe(1);
    expect(punish.p1.hp).toBe(100);

    punish = stepMatch(punish, {}, {}); // tick 9: P1 dashFrame 9 (iFrames === 0), P2 jab active frame 5!
    expect(punish.p1.iFrames).toBe(0);
    expect(punish.p1.hp).toBe(92);
  });

  it('[Combat] T-18 (REQ-07): resolves Best-of-3 KO rounds, resets Round 2 HP/positions & crowns P1 matchWinner', () => {
    let s = enterFighting(false);
    expect(s.phase).toBe('FIGHTING');

    // Helper to KO passive P2 in current round using real moves
    const koOpponentInRound = (startState: MatchState): MatchState => {
      let cur = positionClose(startState, -0.7, 0.7);
      let safety = 0;
      while (cur.phase === 'FIGHTING' && safety < 600) {
        if (Math.abs(cur.p2.x - cur.p1.x) > 1.6) {
          cur = stepMatch(cur, { right: true }, {});
        } else if (cur.p1.meter >= 100 && cur.p1.currentMove === null) {
          cur = stepMatch(cur, { special: true }, {});
        } else if (cur.p1.currentMove === null) {
          cur = stepMatch(cur, { heavy: true }, {});
        } else {
          cur = stepMatch(cur, {}, {});
        }
        safety += 1;
      }
      return cur;
    };

    // Round 1 KO
    s = koOpponentInRound(s);
    expect(s.p2.hp).toBe(0);
    expect(s.p1RoundsWon).toBe(1);
    expect(s.roundWinner).toBe('P1');
    expect(s.matchWinner).toBeNull();

    // Advance through ROUND_END and ROUND_INTRO into Round 2 FIGHTING
    let guard = 0;
    while (s.phase !== 'FIGHTING' && guard < 240) {
      s = stepMatch(s, {}, {});
      guard += 1;
    }
    expect(s.phase).toBe('FIGHTING');
    expect(s.round).toBe(2);
    expect(s.p1.hp).toBe(100);
    expect(s.p2.hp).toBe(100);
    expect(s.p1.x).toBe(-4);
    expect(s.p2.x).toBe(4);

    // Round 2 KO -> Match Win for P1
    s = koOpponentInRound(s);
    guard = 0;
    while (s.phase !== 'MATCH_END' && guard < 200) {
      s = stepMatch(s, {}, {});
      guard += 1;
    }
    expect(s.phase).toBe('MATCH_END');
    expect(s.p1RoundsWon).toBe(2);
    expect(s.matchWinner).toBe('P1');
  });

  it('[Combat] T-19 (REQ-07): resolves 99-second (5940f) round timeout in favor of higher remaining HP', () => {
    let s = positionClose(enterFighting(false), -0.7, 0.7);
    // Land one Jab so P1 leads 100 HP vs 92 HP
    s = stepMatch(s, { jab: true }, {});
    s = stepN(s, 10);
    expect(s.p1.hp).toBe(100);
    expect(s.p2.hp).toBe(92);

    // Run remaining clock out with neutral inputs
    let safety = 0;
    while (s.phase === 'FIGHTING' && safety < 6000) {
      s = stepMatch(s, {}, {});
      safety += 1;
    }
    expect(s.roundTimerFrames).toBe(0);
    expect(s.p1RoundsWon).toBe(1);
    expect(s.roundWinner).toBe('P1');
  });

  it('[Combat] T-20 (REQ-07): deterministic multi-state AI transitions across APPROACH, DEFEND, PUNISH, COMBO & OVERDRIVE', () => {
    const base = enterFighting(true);
    expect(base.phase).toBe('FIGHTING');

    // 1. Far range -> APPROACH
    const farState: MatchState = {
      ...base,
      p1: { ...base.p1, x: -5, facing: 1 },
      p2: { ...base.p2, x: 5, facing: -1 },
    };
    expect(evaluateAiMode(farState, 'P2')).toBe('APPROACH');
    expect(decideAiInput(farState, 'P2').left).toBe(true);

    // 2. P1 mid-startup attack in close range -> DEFEND (P2 holds back = right)
    let threatState = positionClose(base, -0.6, 0.8);
    threatState = stepMatch(threatState, { heavy: true }, {});
    // Reset P2 to idle grounded facing -1 to inspect pure AI defense decision
    threatState = {
      ...threatState,
      p2: { ...threatState.p2, state: 'IDLE', currentMove: null, y: 0, facing: -1 },
    };
    expect(evaluateAiMode(threatState, 'P2')).toBe('DEFEND');
    expect(decideAiInput(threatState, 'P2').right).toBe(true);

    // 3. P1 in STAGGER close range -> PUNISH
    const staggerState: MatchState = {
      ...positionClose(base, -0.6, 0.8),
      p1: { ...base.p1, x: -0.6, state: 'STAGGER', stateFramesLeft: 20, facing: 1 },
    };
    expect(evaluateAiMode(staggerState, 'P2')).toBe('PUNISH');
    const punishIn = decideAiInput(staggerState, 'P2');
    expect(Boolean(punishIn.jab || punishIn.heavy || punishIn.launcher)).toBe(true);

    // 4. P2 hit-confirmed Jab -> COMBO cancel into Heavy
    const comboState: MatchState = {
      ...positionClose(base, -0.6, 0.8),
      p2: {
        ...base.p2,
        x: 0.8,
        facing: -1,
        state: 'ATTACK',
        currentMove: 'jab',
        moveFrame: 8,
        movePhase: 'RECOVERY',
        moveHitConfirmed: true,
      },
    };
    expect(evaluateAiMode(comboState, 'P2')).toBe('COMBO');
    expect(decideAiInput(comboState, 'P2').heavy).toBe(true);

    // 5. P2 at 100 meter in range -> OVERDRIVE
    const overdriveState: MatchState = {
      ...positionClose(base, -0.6, 1.2),
      p2: { ...base.p2, x: 1.2, facing: -1, meter: 100, state: 'IDLE', currentMove: null },
    };
    expect(evaluateAiMode(overdriveState, 'P2')).toBe('OVERDRIVE');
    expect(decideAiInput(overdriveState, 'P2').special).toBe(true);
  });

  it('[Combat] T-21 (REQ-08): transitions TITLE -> ROUND_INTRO -> FIGHTING and freezes all simulation while PAUSED', () => {
    let s = createMatch({ aiEnabled: true });
    expect(s.phase).toBe('TITLE');

    s = startFight(s, false);
    expect(s.phase).toBe('ROUND_INTRO');

    s = stepN(s, STAGE_CONFIG.roundIntroFrames);
    expect(s.phase).toBe('FIGHTING');

    s = togglePause(s);
    expect(s.paused).toBe(true);
    const snapX = s.p1.x;
    const snapTimer = s.roundTimerFrames;
    const snapHp = s.p2.hp;

    s = stepN(s, 30, { right: true, jab: true }, { left: true, heavy: true });
    expect(s.p1.x).toBe(snapX);
    expect(s.roundTimerFrames).toBe(snapTimer);
    expect(s.p2.hp).toBe(snapHp);

    s = togglePause(s);
    expect(s.paused).toBe(false);
    s = stepMatch(s, { right: true }, {});
    expect(s.p1.x).toBeGreaterThan(snapX);
  });

  it('[Combat] T-22 (REQ-08 / Anti-M4): resetMatch wipes 100% of dirty match state and 60Hz replay is bit-identical', () => {
    const runScriptedReplay = (): MatchState => {
      let s = enterFighting(true);
      for (let f = 0; f < 180; f++) {
        const p1In: FighterInput =
          f < 35
            ? { right: true }
            : f === 35
              ? { jab: true }
              : f === 45
                ? { heavy: true }
                : f === 60
                  ? { dash: true, left: true }
                  : f % 25 === 0
                    ? { jab: true }
                    : { right: f % 2 === 0 };
        s = stepMatch(s, p1In);
      }
      return s;
    };

    const replayA = runScriptedReplay();
    const replayB = runScriptedReplay();
    expect(JSON.stringify(replayA)).toBe(JSON.stringify(replayB));

    // Dirty every key field, then invoke resetMatch
    const dirty: MatchState = {
      ...replayA,
      round: 3,
      p1RoundsWon: 2,
      p2RoundsWon: 1,
      matchWinner: 'P1',
      roundWinner: 'P1',
      hitstopFrames: 3,
      p1: { ...replayA.p1, hp: 14, meter: 88, x: 7.5, y: 2.1, parriesLanded: 4, comboCount: 3 },
      p2: { ...replayA.p2, hp: 0, meter: 65, x: -8.2, y: 1.4, state: 'KO' },
    };

    const clean = resetMatch(dirty, true);
    expect(clean.p1.hp).toBe(100);
    expect(clean.p2.hp).toBe(100);
    expect(clean.p1.meter).toBe(0);
    expect(clean.p2.meter).toBe(0);
    expect(clean.p1RoundsWon).toBe(0);
    expect(clean.p2RoundsWon).toBe(0);
    expect(clean.round).toBe(1);
    expect(clean.roundTimerFrames).toBe(STAGE_CONFIG.roundFrames);
    expect(clean.p1.x).toBe(-4);
    expect(clean.p2.x).toBe(4);
    expect(clean.p1.y).toBe(0);
    expect(clean.p2.y).toBe(0);
    expect(clean.hitstopFrames).toBe(0);
    expect(clean.matchWinner).toBeNull();
    expect(clean.p1.parriesLanded).toBe(0);
    expect(clean.p1.comboCount).toBe(0);
  });
});
