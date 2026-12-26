# TASK: Mecha Arena — Three.js 2.5D Deterministic Side-Scrolling Fighter (Hard)

## 1. Problem Overview

Build **Mecha Arena** (`机甲角斗场`), a complete, playable, and deterministically verifiable **2.5D side-scrolling 1v1 fighting game** powered by **Three.js (`0.172.0`)**, **TypeScript (`5.8.2`)**, and **Vite (`6.2.0`)**.

Starting from the `starter/` project (which provides the Three.js 2.5D colosseum scene, lighting, procedural articulated mecha meshes, arcade HUD DOM scaffold, and keyboard input bindings, with core 60Hz combat mechanics left unimplemented), deliver a full fighting game engine and 3D presentation that satisfies **`REQ-01` through `REQ-08`**.

To enable both smooth 60 FPS browser gameplay and headless frame-accurate verification without a GPU, the simulation logic MUST be decoupled in pure TypeScript under `src/core/` (`frameData.ts`, `combatCore.ts`, `aiBrain.ts`, `types.ts`) with zero top-level `window` or `WebGLRenderingContext` dependencies.

---

## 2. Core Functional Requirements (`REQ-01` – `REQ-08`)

### `REQ-01`: 60Hz Deterministic 2.5D Arena Physics & Fighter Positioning
- **Fixed Timestep**: Simulation advances in discrete integer ticks at `60Hz` (`STAGE_CONFIG.dt = 1 / 60` seconds). Given the same initial state and per-frame `(P1, P2)` input tape, `stepMatch` MUST be 100% deterministic (no `Math.random()` or wall-clock `Date.now()` inside `src/core/`).
- **Arena Bounds**:
  - Horizontal stage bounds: `x in [-10, 10]` (`minX = -10`, `maxX = 10`). Fighters are clamped inside `[-10, 10]` at the end of every tick.
  - Ground plane: `groundY = 0`.
  - Gravity: `gravity = 30` (`m/s^2` downward acceleration while airborne).
  - Initial spawn: `P1` at `x = -4, y = 0, facing = +1`; `P2` at `x = +4, y = 0, facing = -1`.
- **Movement & Pushbox**:
  - Grounded fighters in `IDLE`, `WALK`, or `GUARD` can walk horizontally (`walkSpeed = 5.5 m/s`) and jump (`jumpVelocity = 11.5 m/s`) when grounded (`y === 0`).
  - **Auto-Facing**: Fighters automatically face their opponent (`facing = +1` when opponent `x` is greater, `-1` when smaller) whenever grounded and not mid-attack or mid-dash.
  - **Body Pushbox**: Fighters maintain a minimum horizontal body separation (`minBodyDistance = 0.95` m) when overlapping near ground level so rigs do not collapse onto identical coordinates.

### `REQ-02`: 60Hz Frame-Data Moveset & Meter Economy
Each fighter starts each round with `hp = 100` (`maxHp = 100`), and starts a match with `meter = 0` (`maxMeter = 100`, clamped to `[0, 100]`). Implement four distinct frame-data attacks in `FRAME_DATA`:

| Move ID | Key | Startup | Active | Recovery | Total | Base Damage | Meter Cost | Meter Gain (Hit / Guard) | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `jab` | `J` | `4f` | `3f` | `7f` | `14f` | `8` | `0` | `+15` / `+6` | Fast light poke; cancels on hit into `heavy` |
| `heavy` | `K` | `10f` | `4f` | `14f` | `28f` | `18` | `0` | `+22` / `+9` | Mid heavy strike; cancels on hit into `launcher` or `special` |
| `launcher` | `L` | `8f` | `4f` | `12f` | `24f` | `12` | `0` | `+20` / `+8` | Uppercut; launches hit target vertically (`vy = 11.5 m/s`) |
| `special` | `U` | `12f` | `6f` | `16f` | `34f` | `32` | `100` | `0` / `0` | **Overdrive Special**; strictly requires `meter >= 100` and deducts `100` meter on startup |

- **Frame Lifecycle Convention**: When a move initiates on tick `t`, `moveFrame` becomes `1` on tick `t`:
  - `1 <= moveFrame <= startupFrames`: `STARTUP` (no hitbox).
  - `startupFrames < moveFrame <= startupFrames + activeFrames`: `ACTIVE` (hitbox active within `move.range` in front of attacker and vertical overlap `hitHeight`).
  - `startupFrames + activeFrames < moveFrame <= totalFrames`: `RECOVERY` (hitbox inactive).
  - On the tick after `totalFrames`, if not canceled, the fighter returns to `IDLE` (`currentMove = null`, `moveFrame = 0`).
- **Overdrive Meter Gate**: Attempting `special` (`U`) with `meter < 100` MUST NOT initiate the move, deal damage, or consume meter.

### `REQ-03`: Single-Hit Instance Deduplication (`attackInstanceId`) & Hitstop (`4f`)
- **Single-Hit Guard**: Every initiated attack increments a monotonically increasing `attackInstanceId`. Across a multi-frame active window (`3f`–`6f`), a single `attackInstanceId` may resolve (hit, guard, or parry) against the defender **at most once**.
- **Hitstop (`4f`)**: When an attack lands cleanly (or is parried), `state.hitstopFrames` is set to `4`. For the next `4` simulation ticks, `hitstopFrames` counts down (`4 -> 3 -> 2 -> 1 -> 0`) while freezing fighter positions, velocities, action frame counters, hitstun timers, and the round clock (cancel inputs pressed during hitstop remain buffered so follow-up cancels execute cleanly on the first post-hitstop frame).

### `REQ-04`: 3-Stage Combo Cancel Chain & Damage Scaling (`1.0x -> 0.85x -> 0.70x`)
- **Hit-Confirm Cancel Routes**:
  - `jab` -> `heavy`
  - `heavy` -> `launcher` OR `special` (when `meter >= 100`)
  - Cancels are permitted **only when the current move landed a clean unblocked hit** (`moveHitConfirmed === true`), during remaining active or recovery frames (including buffered inputs during hitstop). Whiffed or guarded moves CANNOT cancel early.
- **Combo Damage Scaling**:
  - Successive hits while the defender remains in continuous `HITSTUN` / `LAUNCHED` state increment `comboCount` (`1 -> 2 -> 3`) and scale base damage by `COMBO_SCALING = [1.0, 0.85, 0.70]` (stage 1: `1.00x`, stage 2: `0.85x`, stage 3+: `0.70x`).
  - Damage arithmetic uses two-decimal fixed precision: `round2(x) = Math.round(x * 100) / 100` (e.g., `Jab 8 -> Heavy 15.3 -> Launcher 8.4`, or `Special` as 3rd hit `22.4`).
  - Once the defender recovers to neutral grounded state, combo hit counters reset to `0`.

### `REQ-05`: Directional Guard (`75%` Reduction) & Timed Parry (`4f` Window)
- **Holding Back**: Holding the horizontal input away from the opponent while grounded and in a block-capable state (`IDLE`, `WALK`, `GUARD`) increments `backHoldFrames` by `1` per active frame (resetting to `0` when released or performing another action).
- **Timed Parry (`1 <= backHoldFrames <= 4` at impact)**:
  - Defender takes **`0` damage**.
  - Defender gains **`+25` meter** (clamped at `100`) and increments `parriesLanded`.
  - Attacker is immediately interrupted out of their move into vulnerable **`STAGGER`** state for `24` frames (`currentMove = null`, `state = 'STAGGER'`, `stateFramesLeft = 24`).
  - Triggers `4f` hitstop (`hitstopFrames = 4`) and records a parry event.
- **Directional Guard (`backHoldFrames > 4` at impact)**:
  - Incoming damage is reduced by **`75%`** (`damageTaken = round2(scaledDamage * 0.25)`).
  - Prevents vertical launch and knockdowns, puts defender into `GUARD` blockstun (`blockstunFrames`), and applies horizontal guard pushback (`guardPushbackX`).

### `REQ-06`: Tactical Dash & `8f` Invulnerability (`i-frames`)
- Triggering `dash` while grounded and actionable initiates a `12f` burst displacement (`dashTotalFrames = 12`).
- During frames `1..8` of the dash, the fighter has **`8` invulnerability frames** (`iFrames > 0`, counting `8` down to `1` across the 8 protected ticks): incoming enemy active hitboxes do not connect, deal `0` damage, and inflict no stun.
- During dash recovery frames `9..12`, `iFrames === 0` and the fighter can be hit normally.

### `REQ-07`: Best-of-3 Rounds (`99s` Clock) & Multi-State AI Opponent
- **Best-of-3 (`roundsToWin = 2`)**:
  - Each round runs a `99`-second countdown (`5940` active fighting ticks at `60Hz`).
  - **KO Win**: If a fighter's `hp` reaches `0`, the opponent immediately wins the round (`p1RoundsWon` or `p2RoundsWon` increments by `1`; on simultaneous double-KO, the higher pre-hit HP or P1 tie-break / draw replay rule applies cleanly; when one fighter reaches `2` round wins, the match transitions via `ROUND_END` to `MATCH_END` with `matchWinner = 'P1' | 'P2'`).
  - **Timeout Win**: When `roundTimerFrames` reaches `0`, the fighter with strictly greater `hp` wins the round (if tied HP, neither reaches premature match win without winning 2 rounds, or sudden-death/draw round resets for next round).
  - Between rounds (`ROUND_END -> ROUND_INTRO -> FIGHTING`), fighter positions (`-4` / `+4`), velocities, `hp` (`100`), and transient combat states reset while preserving `p1RoundsWon`, `p2RoundsWon`, and accumulated `meter`.
- **Multi-State AI (`src/core/aiBrain.ts`)**:
  - `decideAiInput(state, side)` and `evaluateAiMode(state, side)` implement deterministic tactical states without randomness: approaching at range (`APPROACH`), guarding/parrying imminent attacks (`DEFEND`), punishing staggered or recovering opponents (`PUNISH`), chaining hit-confirmed cancels (`COMBO`), and firing `Overdrive Special` at `100` meter in range (`OVERDRIVE`).

### `REQ-08`: Match Lifecycle State Machine, Pause, & Zero-Residue Rematch
- **Phases**: `TITLE -> ROUND_INTRO -> FIGHTING -> ROUND_END -> MATCH_END`, plus `paused: boolean` (`PAUSED` overlay).
- **Pause**: Toggling pause (`togglePause(state)` or `input.pause`) freezes simulation combat progression, round timer, HP, meter, and positions until unpaused.
- **Zero-Residue Reset (`resetMatch`)**: Calling `resetMatch(state, startImmediately?)` completely resets HP (`100/100`), meter (`0/0`), round wins (`0/0`), round number (`1`), round timer (`5940f`), positions (`-4` / `+4`, `y = 0`), hitstop (`0`), combo/parry counters (`0`), and `matchWinner = null` with zero leftover state from prior matches.

---

## 3. Required Core Module Contract (`src/core/`)

The automated `verifier/` imports the following public API from `src/core/frameData.ts`, `src/core/combatCore.ts`, and `src/core/aiBrain.ts`:

- `src/core/frameData.ts`:
  - `STAGE_CONFIG`: `{ minX: -10, maxX: 10, groundY: 0, gravity: 30, dt: 1/60, tickHz: 60, roundSeconds: 99, roundsToWin: 2, ... }`
  - `COMBO_SCALING`: `readonly [1.0, 0.85, 0.70]`
  - `PARRY_WINDOW_FRAMES`: `4`
  - `GUARD_DAMAGE_MULTIPLIER`: `0.25`
  - `DASH_TOTAL_FRAMES`: `12`, `DASH_IFRAMES`: `8`
  - `HITSTOP_FRAMES`: `4`
  - `FRAME_DATA`: `Record<MoveId, MoveSpec>` (`jab`, `heavy`, `launcher`, `special`)
- `src/core/combatCore.ts`:
  - `createMatch(options?: { aiEnabled?: boolean }): MatchState`
  - `startFight(state: MatchState, skipIntro?: boolean): MatchState`
  - `togglePause(state: MatchState): MatchState`
  - `resetMatch(state: MatchState, skipToFighting?: boolean): MatchState`
  - `stepMatch(state: MatchState, p1Input?: FighterInput, p2Input?: FighterInput): MatchState`
- `src/core/aiBrain.ts`:
  - `evaluateAiMode(state: MatchState, side?: FighterId): AiMode`
  - `decideAiInput(state: MatchState, side?: FighterId): FighterInput`

---

## 4. Three.js Visual, Audio & Controls Specification

- **Controls**:
  - `A` / `D` (or `ArrowLeft` / `ArrowRight`): Move Left / Right; hold away from opponent to **Guard** (`75%` reduction) or press away `<= 4f` before impact to **Timed Parry** (`0 dmg`, `+25` meter, attacker stagger)
  - Double-tap `A`/`D` or press `Shift`: **Tactical Dash** (`8f` i-frames)
  - `W` (or `Space` / `ArrowUp`): **Jump**
  - `J`: **Jab** (`4f/3f/7f`, `8 dmg`)
  - `K`: **Heavy** (`10f/4f/14f`, `18 dmg`)
  - `L`: **Launcher** (`8f/4f/12f`, `12 dmg` + air launch)
  - `U`: **Overdrive Special** (`12f/6f/16f`, `32 dmg`, `100` meter)
  - `P`: **Pause / Resume**
  - `R`: **Clean Restart / Rematch**
  - `Enter`: Start match from Title screen
- **3D Rendering & Feedback**:
  - Procedural articulated Three.js mecha rigs (`VANGUARD-01` vs `NEMESIS-09`) with distinct attack animations, translucent guard shield, parry shockwave flash, dash thruster trail, hitstop camera shake, 3D impact spark bursts, arcade HUD, and WebAudio synthesized combat SFX.

---

## 5. Objective Acceptance Thresholds

1. `starter/` compiles (`npm --prefix starter run build` -> exit `0`), passes `2/2` smoke tests, and fails `0/20` combat rule tests (`npm --prefix verifier run test:starter` -> exit `1`).
2. `solution/` compiles (`npm --prefix solution run build` -> exit `0`) and passes all `22/22` Vitest 60Hz deterministic tests (`npm --prefix verifier run test:solution` -> exit `0`), writing `verifier/report.json` with `{"total":22,"passed":22,"failed":0,"match_winner":"P1","parry_verified":true}`.
3. All `4/4` negative anti-cheat mutations (`M1` multi-hit single attack, `M2` broken parry window, `M3` zero-meter special, `M4` dirty rematch state) are caught by `npm --prefix verifier run test:mutations` (exit `0`).
4. Repository hygiene check passes (`npm --prefix verifier run check:hygiene` -> exit `0`).
5. Playtest rubric score reaches `>= 85 / 100` with zero blocking visual, console, or WebGL defects.
