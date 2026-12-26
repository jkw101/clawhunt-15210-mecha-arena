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

## Phase 4 — Playtest Feedback & Defect Fixes
1. **Feedback #1 (Hitstop Input Eating)**: Pressing `K` during the `4f` hitstop freeze after `Jab` connected occasionally felt unresponsive if released before freeze ended.
   - *Fix*: Added `bufferedMove` capture during `hitstopFrames > 0` ticks so cancel inputs pressed mid-freeze fire immediately on the first unfrozen frame.
2. **Feedback #2 (Corner Pushback Overlap)**: Landing `Heavy` or `Guard` pushback when the defender stood at `x = +10.0` pushed `P2` into the wall while `P1`'s lunge caused body overlap.
   - *Fix*: Added corner pushback transfer (when defender hits `±10.0`, residual separation pushes the attacker back slightly) plus post-step `resolveBodyPushbox` + `clampStageX`.
3. **Feedback #3 (Visual Clarity of Parry vs Guard)**: Players wanted instant visual confirmation distinguishing a `<= 4f` Parry from a `> 4f` Guard.
   - *Fix*: Added distinct HUD callout banners (`PERFECT PARRY! +25` in gold vs `GUARD` in cyan), an expanding golden `RingGeometry` shockwave + `STAGGER` amber flash on the attacker, and a high-resonance WebAudio harmonic chime.

## Phase 5 — Black-Box Verifier, Anti-Cheat Mutations & Clean-Clone Audit (`verifier/`)
- Authored 22 deterministic Vitest frame-replay tests (`T-01`–`T-22`) validating exact frame boundaries rather than superficial static checks, generating `verifier/report.json`.
- Built `verifier/scripts/run-mutations.mjs` injecting 4 realistic cheating/buggy mutations (`M1` multi-hit single swing, `M2` broken parry window, `M3` zero-meter special, `M4` dirty rematch state) in isolated temporary directories and confirmed `4/4` are caught.
- Built `verifier/scripts/check-hygiene.mjs` enforcing MIT license presence, dependency notices, lockfile completeness, and zero external copyrighted URLs, secrets, or machine-specific paths.
