# Agent & Human Playtest Rubric — Mecha Arena

## 1. Runtime Setup & Controls

### Launch Reference Build
```bash
npm --prefix solution ci
npm --prefix solution run build
npm --prefix solution run preview -- --host 127.0.0.1 --port 4173
```
Open `http://127.0.0.1:4173/` in a WebGL-capable browser (or headless Chromium / Playwright / Puppeteer).

### Complete Control Scheme (`P1: VANGUARD-01`)
| Key(s) | Action | Frame / Rule Summary |
| :---: | :--- | :--- |
| `Enter` (or click **ENGAGE**) | Start Match | Transitions `TITLE -> ROUND_INTRO -> FIGHTING` |
| `A` / `D` (`ArrowLeft` / `ArrowRight`) | Move Left / Right | Walk speed `5.5 m/s`; clamped inside `x in [-10, 10]`; auto-faces opponent |
| Hold Away (`A` when facing right) | Directional Guard (`> 4f`) | Reduces incoming damage by `75%` (`25%` chip), prevents launch, applies pushback |
| Tap/Hold Away `<= 4f` before hit | **Timed Parry** | `0` damage taken, `+25` meter, interrupts attacker into `24f` `STAGGER` |
| Double-tap `A`/`D` or `Shift` | **Tactical Dash** | `12f` burst movement with **`8f` invulnerability (`i-frames`)** |
| `W` (`Space` / `ArrowUp`) | Jump | Vertical impulse `11.5 m/s` under `30 m/s^2` gravity (`groundY = 0`) |
| `J` | **Jab** (Light) | `4f` startup / `3f` active / `7f` recovery, `8 dmg`, cancels on hit -> `K` |
| `K` | **Heavy** (Mid) | `10f` startup / `4f` active / `14f` recovery, `18 dmg`, cancels on hit -> `L` or `U` |
| `L` | **Launcher** (Uppercut) | `8f` startup / `4f` active / `12f` recovery, `12 dmg` + vertical launch |
| `U` | **Overdrive Special** | `12f` startup / `6f` active / `16f` recovery, `32 dmg`, requires & consumes `100` meter |
| `P` | Pause / Resume | Freezes 60Hz simulation, timer, and inputs while displaying `PAUSED` banner |
| `R` | Restart / Rematch | Zero-residue match reset (`100 HP`, `0` meter, `0-0` rounds, `x = -4 / +4`, `99s` timer) |

### Agent Telemetry Hook (`window.__MECHA_ARENA__`)
For automated browser playtesting agents, `solution/` exposes a read/control telemetry bridge on `window.__MECHA_ARENA__`:
- `getState()`: Returns a snapshot of the live 60Hz `MatchState` (`phase`, `frame`, `round`, `roundTimerFrames`, `hitstopFrames`, `p1`, `p2`, `matchWinner`, `lastEvent`).
- `start()`, `togglePause()`, `rematch()`: Lifecycle triggers equivalent to `Enter`, `P`, and `R`.

---

## 2. Five Structured Playtest Flows

### Flow 1 — 3D Scene Boot, Movement, Wall Clamp & Jump (`REQ-01`)
1. Load the page and verify the Three.js `<canvas>` renders the 2.5D colosseum, dynamic lighting, and both articulated procedural mecha rigs (`VANGUARD-01` cyan/cobalt on left, `NEMESIS-09` crimson/amber on right) with `0` console/WebGL errors.
2. Press `Enter` to start Round 1 (`ROUND_INTRO -> FIGHTING`, timer `99`).
3. Hold `A` until reaching the left energy pylon: confirm `P1.x` clamps cleanly at `-10.0`.
4. Press `W` + `D` to jump over `P2`: confirm smooth parabolic arc (`30 m/s^2`), clean landing at `y = 0`, and automatic facing flip (`P1.facing === -1`).

### Flow 2 — Frame-Data Strikes, Hitstop & 3-Hit Scaled Cancel Chain (`REQ-02`, `REQ-03`, `REQ-04`)
1. Close distance to `<= 1.6m` from `P2`.
2. Input rapid `J -> K -> L` (`Jab -> Heavy -> Launcher`) on hit confirm:
   - Observe `4f` hitstop freeze and 3D orange spark burst on each hit.
   - Confirm HUD displays `COMBO x3` banner and `P2` launches vertically into the air on `L`.
   - Confirm scaled damage progression (`8` -> `15.3` -> `8.4`, total `31.7` damage; `P2.hp` drops from `100` to `68.3` when unguarded) and single-hit deduplication per swing.

### Flow 3 — Directional Guard, Timed 4f Parry & Dash 8f i-Frames (`REQ-05`, `REQ-06`)
1. **Directional Guard**: Hold back (`A` while left of `P2`) for `> 0.2s` as `P2` attacks: confirm translucent hex guard barrier appears, chip damage is reduced by `75%`, and `P1` is pushed back without launching.
2. **Timed Parry**: Tap back within `4f` (`~67ms`) of an incoming `P2` strike: confirm gold shockwave ring + chime, `PERFECT PARRY! +25` banner, `0` HP lost, `+25` meter gained, and `P2` enters `STAGGER` wobble posture for counter-punish.
3. **Dash i-Frames**: Press `Shift` (or double-tap `D`) into an active `P2` swing: confirm thruster trail, `iFrames` immunity during the first `8f`, and zero damage taken.

### Flow 4 — Overdrive Meter Gate & Special Execution (`REQ-02`, `REQ-04`)
1. With `P1.meter < 100`, press `U`: confirm `Overdrive Special` does NOT fire and meter is unchanged.
2. Build `P1.meter` to `100` (`OVERDRIVE READY [U]` HUD glow), then press `U` in range (or cancel `J -> K -> U`): confirm `100` meter is consumed, overdrive energy lance VFX & synthesized beam SFX trigger, and `32` base damage (`22.4` as 3rd combo hit) lands.

### Flow 5 — Best-of-3 Match Completion, Pause Freeze & Clean Rematch (`REQ-07`, `REQ-08`)
1. Press `P` mid-fight: confirm timer, fighter animations/positions, and AI actions freeze completely; press `P` again to resume.
2. Defeat `P2` across 2 rounds (`K.O.` -> Round 2 reset -> second `K.O.`): confirm round win pips update (`● ●`), `MATCH_END` overlay announces `P1 WINS MATCH`, and AI actively transitions across approach, guard, combo, and overdrive states during battle.
3. Press `R`: confirm zero-residue rematch (`Round 1`, `99s`, `100 / 100 HP`, `0 / 0` meter, `0 - 0` score, `x = -4 / +4`).

---

## 3. Quantitative 0–100 Scoring Rubric

| ID | Evaluation Dimension | Linked Req | Max | Objective Full-Score Criteria |
| :---: | :--- | :---: | :---: | :--- |
| **R-01** | Three.js 3D Arena & Articulated Mecha Rendering | `REQ-01` | **15** | Procedural 2.5D arena, lighting, camera tracking, and multi-joint mecha rigs render at interactive framerate with 0 console/WebGL errors |
| **R-02** | 60Hz Movement, Gravity, Bounds & Auto-Facing | `REQ-01` | **10** | Crisp `[-10, 10]` clamping, `30 m/s^2` jump arc to `y = 0`, body pushbox, and automatic side-switch facing |
| **R-03** | 4-Move Frame Data, Single-Hit Guard & 4f Hitstop | `REQ-02/03` | **15** | `J/K/L/U` match startup/active/recovery feel, strictly 1 hit per swing, visible `4f` hitstop & sparks, `U` gated at `100` meter |
| **R-04** | 3-Hit Combo Cancel & `1.0x/0.85x/0.70x` Scaling | `REQ-04` | **15** | `Jab -> Heavy -> Launcher/Special` cancels only on hit confirm and applies exact `1.0x -> 0.85x -> 0.70x` scaling |
| **R-05** | Directional Guard (`75%`) & Timed Parry (`4f`) | `REQ-05` | **15** | Sustained back-hold mitigates `75%` damage with shield VFX; `<= 4f` back-press yields `0 dmg`, `+25` meter, and `24f` attacker stagger |
| **R-06** | Tactical Dash `8f` Invulnerability | `REQ-06` | **10** | Dash grants `8f` active i-frames avoiding overlapping attacks, followed by vulnerable recovery |
| **R-07** | Best-of-3 Rounds, 99s Clock & Multi-State AI | `REQ-07` | **10** | 99s countdown, KO/timeout resolution, Best-of-3 win pips, and reactive non-idle AI opponent |
| **R-08** | Lifecycle Phases, Pause Freeze & Clean Rematch | `REQ-08` | **10** | `TITLE/ROUND_INTRO/FIGHTING/ROUND_END/MATCH_END`, `P` freeze, and `R` 100% state reset + WebAudio graceful playback |
| **Total** | **Overall Playtest Score** | `REQ-01..08` | **100** | **Pass Threshold: `>= 85 / 100` AND zero blocking defects** |

### Blocking Defect Disqualifiers (Auto-Fail Regardless of Score)
- Uncaught runtime exception, blank canvas, or WebGL shader failure during startup or combat.
- Single attack draining multi-frame damage on one swing (`M1`), broken parry/guard rule (`M2`), `0`-meter Overdrive activation (`M3`), or leftover HP/round score after pressing `R` (`M4`).
