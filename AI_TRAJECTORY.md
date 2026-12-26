# AI Engineering Trajectory & Playtest Feedback — Mecha Arena

This log documents the end-to-end engineering trajectory from initial benchmark specification to the verified Three.js reference implementation and anti-cheat verification suite.

---

## Phase 1 — Problem Specification & Headless-First Architecture (`TASK.md`)
- **Goal**: Author a Hard-difficulty Three.js side-scrolling fighter benchmark where core combat mechanics (frame data, hitstop, cancel chains, timed parry, i-frames, Best-of-3 rounds, and AI) can be verified deterministically in Node/Vitest without requiring a physical GPU, while rendering expressive 3D articulated mechas in WebGL.
- **Architectural Split**:
  - `src/core/` (`types.ts`, `frameData.ts`, `combatCore.ts`, `aiBrain.ts`): Pure TypeScript `60Hz` fixed-timestep state machine (`dt = 1/60`), zero DOM/WebGL imports, zero `Math.random()`.
  - `src/render/`, `src/audio/`, `src/ui/`: Three.js `0.172.0` 2.5D colosseum renderer, multi-joint procedural mecha rigs, 3D particle VFX, synthesized WebAudio SFX, and arcade HUD consuming `MatchState` snapshots via an accumulator loop in `src/main.ts`.

## Phase 2 — Starter Scaffold Construction (`starter/`)
- Built a complete compilable Vite + TypeScript + Three.js baseline (`npm --prefix starter run build` -> exit `0`).
- Included the full 2.5D industrial colosseum scene, lights, dynamic camera scaffold, procedural articulated `VANGUARD-01` & `NEMESIS-09` mecha meshes, HUD overlay, and keyboard bindings.
- Left `combatCore.ts` and `aiBrain.ts` as clearly documented `TODO(REQ-01..REQ-08)` stubs so baseline smoke checks (`T-01`, `T-02`) pass (`2/2`) while all 20 gameplay rule checks (`T-03`–`T-22`) fail (`0/20`).

## Phase 3 — Reference Core & 3D Presentation Implementation (`solution/`)
- Implemented full `60Hz` frame-accurate physics, pushboxes, auto-facing, `Jab`/`Heavy`/`Launcher`/`Overdrive Special` lifecycles, `attackInstanceId` deduplication, `4f` hitstop with input buffering, `1.0x -> 0.85x -> 0.70x` cancel chains, `4f` timed parry vs `75%` directional guard, `8f` dash i-frames, `99s` Best-of-3 round loop, deterministic tactical AI, and zero-residue rematch.
- Upgraded `mechaRig.ts` and `vfxSystem.ts` so every combat state visibly drives 3D joint articulation: punch extensions, uppercut crouch-and-rise, overdrive energy lance thrust, hexagonal guard dome, golden parry shockwave, thruster dash lean, stagger wobble, and K.O. collapse.
- Added `window.__MECHA_ARENA__` live state inspection hook for automated browser playtesters.

## Phase 4 — Playtest Feedback, Reproducible Snapshots & Defect Fixes

Reproducible 60Hz input tapes and before/after state snapshots for all 5 rubric flows (`Flow-1`..`Flow-5`) and the feedback items below are generated deterministically via:
```bash
npm --prefix verifier run playtest:log
```
which writes [`verifier/playtest-log.json`](./verifier/playtest-log.json).

1. **Feedback #1 (Hitstop Input Eating on Cancel Chain — Verified in `Flow-2`)**:
   - *Input Sequence*: `P1 (-0.7)` vs `P2 (+0.7)` -> `f1: { jab: true }` -> `f5`: Jab hits (`p2.hp: 92`, `hitstopFrames: 4`) -> `f7` (mid-hitstop!): `{ heavy: true }` -> `f10` (first post-hitstop frame): `{}`.
   - *Before Fix*: Mid-hitstop `KeyK` was dropped if released before `f10`, leaving `p1.currentMove === 'jab'` in recovery.
   - *After Fix (`Flow-2.snapshots.buffered_heavy_cancel`)*: `captureMoveBuffer` records `bufferedMove = 'heavy'` (`6f` window) even while `hitstopFrames > 0`; on `f10`, `P1` immediately transitions to `move: "heavy", moveFrame: 1`, landing the 3-hit scaled combo (`100 -> 92 -> 76.7 -> 68.3 HP`, `p2.y > 0.2`).
2. **Feedback #2 (Corner Pushback Overlap — Verified in `Flow-1` & `T-03`)**:
   - *Input Sequence*: Walk/push opponent to `x = ±10.0` arena pylon and land `Heavy` / `Guard` pushback.
   - *After Fix*: `applyPushbackWithCornerTransfer` clamps defender to `[-10, 10]` and transfers `75%` of residual wall pushback backward onto the attacker, followed by `resolveBodyPushbox` (`minBodyDistance = 0.95m`).
3. **Feedback #3 (Parry vs Guard Differentiation & Zero Console/Favicon Errors — Verified in `Flow-3` & Headless Browser)**:
   - *Input Sequence (`Flow-3`)*:
     - Sustained back-hold (`KeyA` held `7f > 4f` vs `P2` Heavy): `p1.state: "GUARD"`, `p1.hp: 95.5` (`75%` reduction), cyan wireframe hex dome + `DIRECTIONAL GUARD (-75%)` banner.
     - Timed parry (`KeyA` held `3f <= 4f` vs `P2` Heavy): `p1.state: "PARRY"`, `p1.hp: 100` (`0` dmg), `p1.meter: 25` (`+25`), `p2.state: "STAGGER"`, `p2.stateFramesLeft: 24`, golden shockwave ring + harmonic chime + `PERFECT PARRY! +25` banner.
   - *Headless Browser Hygiene Fix*: Embedded an inline SVG data-URI `<link rel="icon" ...>` in `starter/index.html` and `solution/index.html` so headless Chromium / WebGL preview produces strictly **`0` console, WebGL, and network 404 errors**.

### Quantitative Playtest Rubric Evaluation (`verifier/playtest-log.json` + Independent Headless Browser Verification)

`npm --prefix verifier run playtest:log` computes `R-02`–`R-08` (`85 / 85` points max) dynamically from actual 60Hz flow assertions and explicitly marks `R-01` (`15` points, Three.js WebGL rendering & `0` console/WebGL/404 errors) as requiring independent browser verification (never hardcoded in Node SSR):

| Rubric ID | Dimension | Max | Measured | Verification Mode & Evidence |
| :---: | :--- | :---: | :---: | :--- |
| `R-01` | Three.js 3D Arena & Articulated Mecha Rendering (`0` console/WebGL/404 errors) | 15 | **15** *(browser)* | **Independent Headless Chromium WebGL Preview**: 3/3 `200 OK` requests (`/`, bundle JS, bundle CSS), inline SVG `link[rel=icon]`, `0` console/WebGL/404 errors |
| `R-02` | 60Hz Movement, `30 m/s^2` Gravity, `[-10, 10]` Bounds & Auto-Facing | 10 | **10** | Dynamic (`playtest-log.json` `Flow-1`: `left_wall_clamp.p1.x = -10`, `landed_crossup.p1.facing = -1`) |
| `R-03` | 4-Move Frame Data, `attackInstanceId` Deduplication & `4f` Hitstop | 15 | **15** | Dynamic (`playtest-log.json` `Flow-2` `hitstopFrames = 4` & `Flow-4` `100` meter gate) |
| `R-04` | 3-Hit Hit-Confirm Cancel & `1.0x -> 0.85x -> 0.70x` Scaling | 15 | **15** | Dynamic (`playtest-log.json` `Flow-2`: `p2.hp: 100 -> 92 -> 76.7 -> 68.3`) |
| `R-05` | Directional Guard (`75%` reduction) & Timed `4f` Parry (`+25` meter, `24f` stagger) | 15 | **15** | Dynamic (`playtest-log.json` `Flow-3`: `guard_mitigation.p1.hp = 95.5`, `timed_parry.p1.meter = 25`) |
| `R-06` | Tactical Dash `8f` Invulnerability (`i-frames`) | 10 | **10** | Dynamic (`playtest-log.json` `Flow-3`: `dash_iframes_start.p1.iFrames = 8`, `dash_evaded.p1.hp = 100`) |
| `R-07` | Best-of-3 Rounds (`99s` Clock) & Deterministic Multi-State AI | 10 | **10** | Dynamic (`playtest-log.json` `Flow-5`: `match_end.matchWinner = "P1"`, `score = "2-0"`) |
| `R-08` | Lifecycle Phases, `P` Pause Freeze & `R` Zero-Residue Rematch | 10 | **10** | Dynamic (`playtest-log.json` `Flow-5`: `paused_freeze`, `clean_rematch`: `100/100 HP`, `0/0` meter, `0-0`) |
| **Subtotal (Headless)** | **Automated 60Hz Core (`R-02..R-08`)** | **85** | **85** | **Computed dynamically in `verifier/playtest-log.json` (`blocking_defects: 0`)** |
| **Combined Total** | **Headless Core + Independent Browser `R-01` (`Pass >= 85 / 100`)** | **100** | **100** | **Headless `85/85` + Independent Chromium WebGL `R-01` `15/15`** |

## Phase 5 — Black-Box Verifier, Anti-Cheat Mutations & Clean-Clone Audit (`verifier/`)
- Authored 22 deterministic Vitest frame-replay tests (`T-01`–`T-22`) validating exact frame boundaries rather than superficial static checks, generating `verifier/report.json`.
- Built `verifier/scripts/run-mutations.mjs` injecting 4 realistic cheating/buggy mutations (`M1` multi-hit single swing, `M2` broken parry window, `M3` zero-meter special, `M4` dirty rematch state) in isolated temporary directories and confirmed `4/4` are caught.
- Built `verifier/scripts/check-hygiene.mjs` enforcing MIT license presence, dependency notices, lockfile completeness, and zero external copyrighted URLs, secrets, or machine-specific paths.
