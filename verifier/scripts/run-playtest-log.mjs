import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const verifierDir = path.resolve(__dirname, '..');
const solutionCoreDir = path.resolve(verifierDir, '../solution/src/core');

function snapshot(state) {
  return {
    frame: state.frame,
    phase: state.phase,
    paused: state.paused,
    round: state.round,
    roundTimerSec: Math.ceil(state.roundTimerFrames / 60),
    hitstopFrames: state.hitstopFrames,
    aiMode: state.aiMode,
    score: `${state.p1RoundsWon}-${state.p2RoundsWon}`,
    matchWinner: state.matchWinner,
    p1: {
      x: Number(state.p1.x.toFixed(2)),
      y: Number(state.p1.y.toFixed(2)),
      facing: state.p1.facing,
      hp: state.p1.hp,
      meter: state.p1.meter,
      state: state.p1.state,
      move: state.p1.currentMove,
      moveFrame: state.p1.moveFrame,
      iFrames: state.p1.iFrames,
      comboCount: state.p1.comboCount,
      parriesLanded: state.p1.parriesLanded,
    },
    p2: {
      x: Number(state.p2.x.toFixed(2)),
      y: Number(state.p2.y.toFixed(2)),
      facing: state.p2.facing,
      hp: state.p2.hp,
      meter: state.p2.meter,
      state: state.p2.state,
      move: state.p2.currentMove,
      stateFramesLeft: state.p2.stateFramesLeft,
    },
  };
}

const vite = await createServer({
  root: verifierDir,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const frameMod = await vite.ssrLoadModule(path.join(solutionCoreDir, 'frameData.ts'));
  const core = await vite.ssrLoadModule(path.join(solutionCoreDir, 'combatCore.ts'));
  const { FRAME_DATA } = frameMod;
  const { createMatch, startFight, stepMatch, togglePause, resetMatch } = core;

  const stepN = (st, n, p1 = {}, p2 = {}) => {
    let cur = st;
    for (let i = 0; i < n; i++) cur = stepMatch(cur, p1, p2);
    return cur;
  };

  const flows = [];

  // Flow 1: Boot, Movement, [-10, 10] Wall Clamp, Jump Arc & Auto-Facing Cross-Up
  let f1 = startFight(createMatch({ aiEnabled: false }), false);
  const f1IntroSnap = snapshot(f1);
  f1 = stepN(f1, 60); // ROUND_INTRO -> FIGHTING
  f1 = stepN(f1, 130, { left: true }, {});
  const f1WallSnap = snapshot(f1);
  f1 = { ...f1, p1: { ...f1.p1, x: 2.5, y: 0 }, p2: { ...f1.p2, x: -2.5, y: 0 } };
  f1 = stepMatch(f1, { jump: true }, {});
  const f1JumpStart = snapshot(f1);
  f1 = stepN(f1, 50);
  const f1Landed = snapshot(f1);
  flows.push({
    flow_id: 'Flow-1',
    title: 'Arena Bounds [-10, 10], 30 m/s^2 Jump Arc & Cross-Up Auto-Facing',
    inputs: ['Enter (ROUND_INTRO 60f -> FIGHTING)', 'Hold KeyA x130f -> left wall clamp', 'Cross-up + KeyW jump -> 50f landing'],
    snapshots: { intro: f1IntroSnap, left_wall_clamp: f1WallSnap, jump_takeoff: f1JumpStart, landed_crossup: f1Landed },
    verified: f1WallSnap.p1.x === -10 && f1JumpStart.p1.y > 0 && f1Landed.p1.y === 0 && f1Landed.p1.facing === -1,
  });

  // Flow 2: Hitstop Input Buffer & 3-Hit Scaled Cancel Chain (Jab -> Heavy -> Launcher)
  let f2 = startFight(createMatch({ aiEnabled: false }), true);
  f2 = { ...f2, p1: { ...f2.p1, x: -0.7, facing: 1 }, p2: { ...f2.p2, x: 0.7, facing: -1 } };
  f2 = stepMatch(f2, { jab: true }, {});
  f2 = stepN(f2, 4); // Jab active frame 5 hits -> 4f hitstop
  const f2Hit1 = snapshot(f2);
  // Press Heavy DURING hitstop frame 2 (verifies Feedback #1 hitstop input buffer!)
  f2 = stepMatch(f2, {}, {});
  f2 = stepMatch(f2, { heavy: true }, {});
  f2 = stepN(f2, 2); // finish hitstop
  f2 = stepMatch(f2, {}, {}); // auto-cancels into Heavy frame 1 from hitstop buffer!
  const f2BufferedCancel = snapshot(f2);
  f2 = stepN(f2, 10); // Heavy frame 11 hits (15.3 scaled dmg)
  const f2Hit2 = snapshot(f2);
  f2 = stepN(f2, 4); // drain hitstop
  f2 = stepMatch(f2, { launcher: true }, {});
  f2 = stepN(f2, 8); // Launcher frame 9 hits (8.4 scaled dmg + launch)
  f2 = stepN(f2, 6); // airborne
  const f2Hit3Launch = snapshot(f2);
  flows.push({
    flow_id: 'Flow-2',
    title: '4f Hitstop Input Buffer & 3-Hit Scaled Cancel (1.0x -> 0.85x -> 0.70x)',
    inputs: ['KeyJ (Jab hit @ f5, 8 dmg)', 'KeyK buffered mid-hitstop -> Heavy cancel (15.3 dmg)', 'KeyL -> Launcher cancel (8.4 dmg + airborne launch)'],
    snapshots: { hit1_jab: f2Hit1, buffered_heavy_cancel: f2BufferedCancel, hit2_heavy: f2Hit2, hit3_launcher_airborne: f2Hit3Launch },
    verified:
      f2Hit1.hitstopFrames === 4 &&
      f2BufferedCancel.p1.move === 'heavy' &&
      Math.abs(f2Hit3Launch.p2.hp - 68.3) < 0.05 &&
      f2Hit3Launch.p2.y > 0.2,
  });

  // Flow 3: Directional Guard (-75%), Timed 4f Parry (+25 meter & 24f STAGGER) & Dash 8f i-Frames
  let f3Guard = startFight(createMatch({ aiEnabled: false }), true);
  f3Guard = { ...f3Guard, p1: { ...f3Guard.p1, x: -0.7, facing: 1 }, p2: { ...f3Guard.p2, x: 0.7, facing: -1 } };
  f3Guard = stepN(f3Guard, 6, { left: true }, {});
  f3Guard = stepMatch(f3Guard, { left: true }, { heavy: true });
  f3Guard = stepN(f3Guard, 10, { left: true }, {});
  const f3GuardSnap = snapshot(f3Guard);

  let f3Parry = startFight(createMatch({ aiEnabled: false }), true);
  f3Parry = { ...f3Parry, p1: { ...f3Parry.p1, x: -0.7, facing: 1 }, p2: { ...f3Parry.p2, x: 0.7, facing: -1 } };
  f3Parry = stepMatch(f3Parry, {}, { heavy: true });
  f3Parry = stepN(f3Parry, 7);
  f3Parry = stepN(f3Parry, 3, { left: true }, {}); // 3f <= 4f window
  const f3ParrySnap = snapshot(f3Parry);

  let f3Dash = startFight(createMatch({ aiEnabled: false }), true);
  f3Dash = { ...f3Dash, p1: { ...f3Dash.p1, x: -0.8, facing: 1 }, p2: { ...f3Dash.p2, x: 0.8, facing: -1 } };
  f3Dash = stepMatch(f3Dash, {}, { jab: true });
  f3Dash = stepMatch(f3Dash, { dash: true, left: true }, {});
  const f3DashStartSnap = snapshot(f3Dash);
  f3Dash = stepN(f3Dash, 6);
  const f3DashEvadedSnap = snapshot(f3Dash);

  flows.push({
    flow_id: 'Flow-3',
    title: 'Directional Guard (75% mitigation), Timed 4f Parry & Dash 8f i-Frames',
    inputs: ['Hold KeyA >4f vs Heavy -> 4.5 chip dmg', 'Tap KeyA 3f before Heavy -> 0 dmg, +25 meter, P2 STAGGER 24f', 'Shift+KeyA Dash -> 8f i-frames evade Jab'],
    snapshots: { guard_mitigation: f3GuardSnap, timed_parry: f3ParrySnap, dash_iframes_start: f3DashStartSnap, dash_evaded: f3DashEvadedSnap },
    verified:
      Math.abs(f3GuardSnap.p1.hp - 95.5) < 0.05 &&
      f3ParrySnap.p1.hp === 100 &&
      f3ParrySnap.p1.meter === 25 &&
      f3ParrySnap.p2.state === 'STAGGER' &&
      f3DashEvadedSnap.p1.hp === 100,
  });

  // Flow 4: Overdrive 100-Meter Gate & 32-Damage Special Execution
  let f4 = startFight(createMatch({ aiEnabled: false }), true);
  f4 = { ...f4, p1: { ...f4.p1, x: -0.8, meter: 50, facing: 1 }, p2: { ...f4.p2, x: 1.0, facing: -1 } };
  f4 = stepMatch(f4, { special: true }, {});
  const f4BlockedSnap = snapshot(f4);
  f4 = { ...f4, p1: { ...f4.p1, meter: 100 } };
  f4 = stepMatch(f4, { special: true }, {});
  f4 = stepN(f4, 12);
  const f4LandedSnap = snapshot(f4);
  flows.push({
    flow_id: 'Flow-4',
    title: 'Overdrive Special Meter Gate (<100 blocked, 100 fires 32 dmg)',
    inputs: ['KeyU @ 50 meter -> rejected', 'KeyU @ 100 meter -> 12f startup -> 32 dmg @ f13, meter=0'],
    snapshots: { blocked_at_50_meter: f4BlockedSnap, landed_at_100_meter: f4LandedSnap },
    verified: f4BlockedSnap.p1.move === null && f4LandedSnap.p2.hp === 68 && f4LandedSnap.p1.meter === 0,
  });

  // Flow 5: Pause Freeze, Best-of-3 Match Win vs Live AI & Zero-Residue Rematch
  let f5 = startFight(createMatch({ aiEnabled: true }), true);
  f5 = togglePause(f5);
  const timerBeforePauseStep = f5.roundTimerFrames;
  f5 = stepN(f5, 20, { right: true, jab: true });
  const f5PausedSnap = snapshot(f5);
  const pauseFroze = f5.roundTimerFrames === timerBeforePauseStep && f5.p1.x === -4;
  f5 = togglePause(f5);

  let guard = 0;
  while (f5.phase !== 'MATCH_END' && guard < 5000) {
    if (f5.phase === 'FIGHTING') {
      const dist = Math.abs(f5.p2.x - f5.p1.x);
      const p1Back = f5.p1.facing === 1 ? { left: true } : { right: true };
      const p1Fwd = f5.p1.facing === 1 ? { right: true } : { left: true };

      const p2MoveSpec = f5.p2.currentMove ? FRAME_DATA[f5.p2.currentMove] : null;
      const p2ImminentImpact =
        f5.p2.state === 'ATTACK' &&
        p2MoveSpec !== null &&
        ((f5.p2.movePhase === 'STARTUP' && p2MoveSpec.startupFrames - f5.p2.moveFrame <= 2) ||
          f5.p2.movePhase === 'ACTIVE');

      if (f5.p1.currentMove === 'jab' && f5.p1.moveHitConfirmed) {
        f5 = stepMatch(f5, { heavy: true });
      } else if (f5.p1.currentMove === 'heavy' && f5.p1.moveHitConfirmed) {
        f5 = stepMatch(f5, f5.p1.meter >= 100 ? { special: true } : { launcher: true });
      } else if (p2ImminentImpact && dist <= p2MoveSpec.range + 0.6) {
        // Frame-accurate <=4f timed parry against AI strike -> 0 dmg, +25 meter, 24f AI stagger!
        f5 = stepMatch(f5, p1Back);
      } else if (
        f5.p1.meter >= 100 &&
        f5.p1.currentMove === null &&
        dist <= 3.3 &&
        f5.p2.iFrames === 0 &&
        f5.p2.state !== 'GUARD'
      ) {
        f5 = stepMatch(f5, { special: true });
      } else if (
        (f5.p2.state === 'STAGGER' || (f5.p2.state === 'ATTACK' && f5.p2.movePhase === 'RECOVERY')) &&
        dist <= 2.05 &&
        f5.p1.currentMove === null
      ) {
        // Punish staggered/recovering AI with Jab -> Heavy -> Launcher/Special chain
        f5 = stepMatch(f5, { jab: true });
      } else if (dist > 1.75 && f5.p2.state !== 'ATTACK') {
        f5 = stepMatch(f5, p1Fwd);
      } else {
        f5 = stepMatch(f5, {});
      }
    } else {
      f5 = stepMatch(f5, {});
    }
    guard += 1;
  }
  const f5MatchEndSnap = snapshot(f5);
  const f5RematchSnap = snapshot(resetMatch(f5, false));

  flows.push({
    flow_id: 'Flow-5',
    title: 'Pause Freeze, Best-of-3 Live AI Duel & Zero-Residue Rematch',
    inputs: ['KeyP pause x20f -> frozen -> KeyP resume', 'Deterministic P1 offense vs multi-state AI -> 2-0 MATCH_END', 'KeyR resetMatch -> 100/100 HP, 0/0 meter, 0-0 score'],
    snapshots: { paused_freeze: f5PausedSnap, match_end: f5MatchEndSnap, clean_rematch: f5RematchSnap },
    verified:
      pauseFroze &&
      f5MatchEndSnap.phase === 'MATCH_END' &&
      f5MatchEndSnap.matchWinner === 'P1' &&
      f5RematchSnap.p1.hp === 100 &&
      f5RematchSnap.p2.hp === 100 &&
      f5RematchSnap.p1.meter === 0 &&
      f5RematchSnap.score === '0-0',
  });

  const flowById = Object.fromEntries(flows.map((f) => [f.flow_id, f]));
  const f1Ok = Boolean(flowById['Flow-1']?.verified);
  const f2Ok = Boolean(flowById['Flow-2']?.verified);
  const f3Snap = flowById['Flow-3']?.snapshots;
  const f3DefenseOk = Boolean(
    f3Snap &&
      Math.abs(f3Snap.guard_mitigation.p1.hp - 95.5) < 0.05 &&
      f3Snap.timed_parry.p1.hp === 100 &&
      f3Snap.timed_parry.p1.meter === 25 &&
      f3Snap.timed_parry.p2.state === 'STAGGER'
  );
  const f3DashOk = Boolean(
    f3Snap &&
      f3Snap.dash_iframes_start.p1.iFrames === 8 &&
      f3Snap.dash_evaded.p1.hp === 100
  );
  const f4Ok = Boolean(flowById['Flow-4']?.verified);
  const f5Snap = flowById['Flow-5']?.snapshots;
  const f5MatchOk = Boolean(
    f5Snap &&
      f5Snap.match_end.phase === 'MATCH_END' &&
      f5Snap.match_end.matchWinner === 'P1'
  );
  const f5LifecycleOk = Boolean(
    pauseFroze &&
      f5Snap &&
      f5Snap.clean_rematch.p1.hp === 100 &&
      f5Snap.clean_rematch.p2.hp === 100 &&
      f5Snap.clean_rematch.p1.meter === 0 &&
      f5Snap.clean_rematch.score === '0-0'
  );

  const allFlowsVerified = flows.every((f) => f.verified);
  const blockingDefects = flows.filter((f) => !f.verified).length;

  const rubricBreakdown = [
    {
      id: 'R-01',
      dimension: 'Three.js 3D Arena & Articulated Mecha Rendering (0 console/WebGL/404 errors)',
      max: 15,
      score: null,
      verification_mode: 'external_headless_browser_required',
      verified: null,
      note: 'Node SSR cannot execute WebGL or inspect browser console/network logs; verify independently via headless Chromium against solution preview.',
    },
    {
      id: 'R-02',
      dimension: '60Hz Movement, Gravity, [-10, 10] Bounds & Auto-Facing',
      max: 10,
      score: f1Ok ? 10 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f1Ok,
    },
    {
      id: 'R-03',
      dimension: '4-Move Frame Data, Single-Hit Guard & 4f Hitstop',
      max: 15,
      score: f2Ok && f4Ok ? 15 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f2Ok && f4Ok,
    },
    {
      id: 'R-04',
      dimension: '3-Hit Combo Cancel & 1.0x/0.85x/0.70x Scaling',
      max: 15,
      score: f2Ok ? 15 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f2Ok,
    },
    {
      id: 'R-05',
      dimension: 'Directional Guard (75%) & Timed Parry (4f)',
      max: 15,
      score: f3DefenseOk ? 15 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f3DefenseOk,
    },
    {
      id: 'R-06',
      dimension: 'Tactical Dash 8f Invulnerability',
      max: 10,
      score: f3DashOk ? 10 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f3DashOk,
    },
    {
      id: 'R-07',
      dimension: 'Best-of-3 Rounds, 99s Clock & Multi-State AI',
      max: 10,
      score: f5MatchOk ? 10 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f5MatchOk,
    },
    {
      id: 'R-08',
      dimension: 'Lifecycle Phases, Pause Freeze & Clean Rematch',
      max: 10,
      score: f5LifecycleOk ? 10 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f5LifecycleOk,
    },
  ];

  const headlessMaxScore = rubricBreakdown
    .filter((r) => r.verification_mode === 'headless_60hz_replay')
    .reduce((acc, r) => acc + r.max, 0);
  const headlessComputedScore = rubricBreakdown
    .filter((r) => r.verification_mode === 'headless_60hz_replay')
    .reduce((acc, r) => acc + (r.score ?? 0), 0);

  const output = {
    suite: 'mecha-arena-playtest-trajectory',
    timestamp: new Date().toISOString(),
    node_version: process.version,
    all_flows_verified: allFlowsVerified,
    blocking_defects: blockingDefects,
    headless_core_score: headlessComputedScore,
    headless_core_max: headlessMaxScore,
    browser_r01_max: 15,
    browser_r01_status: 'requires_independent_browser_check',
    rubric_pass_threshold: 85,
    headless_threshold_met: allFlowsVerified && blockingDefects === 0 && headlessComputedScore >= 85,
    rubric_breakdown: rubricBreakdown,
    flows,
  };

  const outPath = path.resolve(verifierDir, 'playtest-log.json');
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(
    `[playtest:log] Verified ${flows.filter((f) => f.verified).length}/${flows.length} playtest flows | Headless core score: ${headlessComputedScore}/${headlessMaxScore} (R-01 15pt requires independent browser WebGL check) | blocking_defects=${blockingDefects} -> Wrote verifier/playtest-log.json`
  );

  if (!allFlowsVerified || blockingDefects > 0) {
    process.exit(1);
  }
} finally {
  await vite.close();
}
