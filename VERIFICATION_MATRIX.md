# Verification Matrix — Requirements, Tests, Mutations & Rubric Mapping

This matrix maps every requirement in [`TASK.md`](./TASK.md) (`REQ-01`–`REQ-08`) and every benchmark Acceptance Criterion (`AC 1`–`AC 5`) to deterministic automated tests in [`verifier/tests/combat.spec.ts`](./verifier/tests/combat.spec.ts), anti-cheat negative mutants in [`verifier/scripts/run-mutations.mjs`](./verifier/scripts/run-mutations.mjs), and playtest items in [`PLAYTEST_RUBRIC.md`](./PLAYTEST_RUBRIC.md).

---

## 1. Requirement-to-Test & Rubric Traceability (`REQ-01` – `REQ-08`)

| Req ID | Specification Summary | Automated Vitest IDs (`verifier/`) | Rubric Item | Objective Pass Condition |
| :---: | :--- | :--- | :---: | :--- |
| **`REQ-01`** | 60Hz deterministic 2.5D arena (`x in [-10, 10]`, `gravity = 30`, `groundY = 0`, `dt = 1/60`), jump arc, pushbox & auto-facing | `T-01` (Smoke), `T-02` (Smoke), `T-03`, `T-04` | `R-01`, `R-02` | `starter/` passes `T-01..02` (`2/2`); `solution/` clamps `x` to `[-10, 10]`, lands jump at `y = 0, vy = 0`, and flips `facing` on cross-up |
| **`REQ-02`** | 4 frame-data moves (`Jab 4/3/7 8dmg`, `Heavy 10/4/14 18dmg`, `Launcher 8/4/12 12dmg+launch`, `Special 12/6/16 32dmg 100 meter`) | `T-05`, `T-06`, `T-07`, `T-08`, `T-09` | `R-03` | Startup frames deal `0` dmg; active frames deal exact base dmg & launch velocity; `Special` blocked when `meter < 100` (`Anti-M3`) |
| **`REQ-03`** | Single-hit deduplication (`attackInstanceId`) & `4f` Hitstop freeze | `T-10`, `T-11` | `R-03` | Multi-frame active overlap damages target strictly once (`Anti-M1`); `hitstopFrames` starts at `4` and freezes fighter frame timers for `4` ticks |
| **`REQ-04`** | 3-hit hit-confirm cancel (`Jab -> Heavy -> Launcher/Special`) & combo damage scaling (`1.0x -> 0.85x -> 0.70x`) | `T-12`, `T-13` | `R-04` | Whiff/guarded attacks cannot cancel; hit-confirmed chain lands 3 hits with `1.00x`, `0.85x`, `0.70x` damage multipliers |
| **`REQ-05`** | Directional guard (`75%` damage reduction + pushback) & `4f` timed parry (`0 dmg`, `+25` meter, `24f` attacker stagger) | `T-14`, `T-15`, `T-16` | `R-05` | Back held `> 4f` takes `25%` chip damage; back held `1..4f` takes `0 dmg`, adds `+25` meter, sets `STAGGER` (`parry_verified: true`, `Anti-M2`) |
| **`REQ-06`** | Tactical dash with `8f` invulnerability (`i-frames`) | `T-17` | `R-06` | Active enemy hitboxes during dash frames `1..8` deal `0 dmg`; frame `9+` recovery becomes vulnerable |
| **`REQ-07`** | Best-of-3 rounds (`99s` timer), KO & timeout win resolution, deterministic multi-state AI (`aiBrain.ts`) | `T-18`, `T-19`, `T-20` | `R-07` | KO at `0 HP` awards round & resets Round 2; 2 round wins set `MATCH_END` (`match_winner: "P1"`); timeout awards higher HP; AI covers approach/defend/punish/combo/overdrive |
| **`REQ-08`** | Match state machine (`TITLE -> ROUND_INTRO -> FIGHTING -> ROUND_END -> MATCH_END`), `PAUSED`, and zero-residue `resetMatch` | `T-21`, `T-22` | `R-08` | Pause freezes all timers/state; `resetMatch` restores `100 HP`, `0` meter, `0-0` rounds, `-4/+4` spawn (`Anti-M4`), and identical input tapes produce identical replays |

---

## 2. Full Test Catalog (`T-01` – `T-22`)

| Test ID | Category | Expected on `starter/` | Expected on `solution/` | Assertion Target |
| :---: | :---: | :---: | :---: | :--- |
| `T-01` | Smoke | **PASS** | **PASS** | Exports core functions/constants and creates initial `TITLE` `MatchState` (`100 HP`, `0` meter) |
| `T-02` | Smoke | **PASS** | **PASS** | `STAGE_CONFIG` (`[-10, 10]`, `gravity=30`, `dt=1/60`) & `FRAME_DATA` 4-move schema integrity |
| `T-03` | Combat (`REQ-01`) | FAIL | **PASS** | Arena boundary clamping at `x = -10` / `x = +10` and cross-up auto-facing flip |
| `T-04` | Combat (`REQ-01`) | FAIL | **PASS** | Jump impulse (`vy > 0`) and `30 m/s^2` gravity arc landing cleanly at `y = 0` |
| `T-05` | Combat (`REQ-02`) | FAIL | **PASS** | `Jab` (`4f/3f/7f`, `8 dmg`, meter gain) exact frame timing |
| `T-06` | Combat (`REQ-02`) | FAIL | **PASS** | `Heavy` (`10f/4f/14f`, `18 dmg`, hitstun & knockback) exact frame timing |
| `T-07` | Combat (`REQ-02`) | FAIL | **PASS** | `Launcher` (`8f/4f/12f`, `12 dmg` + vertical launch `y > 0, vy > 0`) |
| `T-08` | Combat (`REQ-02`) | FAIL | **PASS** | `Overdrive Special` (`12f/6f/16f`, `32 dmg`, deducts `100` meter when full) |
| `T-09` | Combat (`REQ-02`) | FAIL | **PASS** | `Overdrive Special` rejected when `meter < 100` (`0`, `50`, `99`) |
| `T-10` | Combat (`REQ-03`) | FAIL | **PASS** | Single-hit deduplication (`attackInstanceId`) across `3f`–`6f` active windows |
| `T-11` | Combat (`REQ-03`) | FAIL | **PASS** | `4f` Hitstop freeze (`hitstopFrames: 4 -> 0`) pausing fighter action timers |
| `T-12` | Combat (`REQ-04`) | FAIL | **PASS** | Hit-confirm cancel chain (`Jab -> Heavy -> Launcher`) allowed on hit, blocked on whiff |
| `T-13` | Combat (`REQ-04`) | FAIL | **PASS** | 3-stage combo damage scaling (`1.0x -> 0.85x -> 0.70x`) & post-recovery reset |
| `T-14` | Combat (`REQ-05`) | FAIL | **PASS** | Sustained directional guard (`> 4f` back-hold) `75%` damage reduction & pushback |
| `T-15` | Combat (`REQ-05`) | FAIL | **PASS** | Timed Parry (`<= 4f` back-hold): `0 dmg`, `+25` meter, attacker `24f` `STAGGER` |
| `T-16` | Combat (`REQ-05`) | FAIL | **PASS** | Parry window boundary: `>= 5f` early back-hold or forward hold never triggers parry |
| `T-17` | Combat (`REQ-06`) | FAIL | **PASS** | Dash `8f` invulnerability (`iFrames` ticks `1..8` immune, tick `9+` vulnerable) |
| `T-18` | Combat (`REQ-07`) | FAIL | **PASS** | Best-of-3 KO progression (`Round 1 -> Round 2 -> MATCH_END`, `match_winner: "P1"`) |
| `T-19` | Combat (`REQ-07`) | FAIL | **PASS** | `99s` (`5940f`) round timeout awards round to higher-HP fighter |
| `T-20` | Combat (`REQ-07`) | FAIL | **PASS** | Multi-state AI (`APPROACH`, `DEFEND`, `PUNISH`, `COMBO`, `OVERDRIVE`) deterministic transitions |
| `T-21` | Combat (`REQ-08`) | FAIL | **PASS** | Full phase state machine (`TITLE -> ROUND_INTRO -> FIGHTING -> ROUND_END -> MATCH_END`) & `PAUSED` freeze |
| `T-22` | Combat (`REQ-08`) | FAIL | **PASS** | Zero-residue `resetMatch` / `REMATCH` & bit-identical 60Hz deterministic replay |

---

## 3. Anti-Cheat Negative Mutation Suite (`npm --prefix verifier run test:mutations`)

Machine-generated and cross-checked against [`verifier/mutations-report.json`](./verifier/mutations-report.json) by `npm --prefix verifier run check:hygiene`:

| Mutant ID | Injected Fault | Target Defect Class | Catching Tests | Required Verifier Outcome |
| :---: | :--- | :--- | :--- | :---: |
| **`M1`** | Disable `attackInstanceId` hit deduplication | Single swing drains HP on every active frame | `T-07`, `T-10`, `T-19` | Verifier **FAILS** (Mutant Caught) |
| **`M2`** | Break `4f` parry window check (`<= 999` unconditional auto-parry) | Sustained guard illegally triggers 0-dmg auto-parry | `T-14`, `T-16` | Verifier **FAILS** (Mutant Caught) |
| **`M3`** | Remove `meter >= 100` gate on `Overdrive Special` | Free `32 dmg` ultimate at `0` meter | `T-09` | Verifier **FAILS** (Mutant Caught) |
| **`M4`** | Leave prior `hp` / `roundsWon` unreset in `resetMatch` | Dirty state leaking across rematches | `T-22` | Verifier **FAILS** (Mutant Caught) |

---

## 4. Benchmark Acceptance Criteria (`AC 1` – `AC 5`) Checklist

| AC | Criterion | Verification Artifact & Command | Pass Condition |
| :---: | :--- | :--- | :--- |
| **AC 1** | Complete Hard Three.js side-scrolling fighter benchmark (`TASK.md`, `starter/`, pinned env, `solution/`, `patch.diff`) | `npm --prefix starter ci && npm --prefix starter run build` | Exit `0`; all deliverables & `package-lock.json` present |
| **AC 2** | Reference `solution/` builds & runs playably in stated environment | `npm --prefix solution ci && npm --prefix solution run build` + browser preview | Exit `0`; playable 3D Best-of-3 match with 0 console/WebGL errors |
| **AC 3** | Dual verification materials: executable test suite + Agent playtest rubric | `npm --prefix verifier run test:solution` + `PLAYTEST_RUBRIC.md` | `22/22 PASS` (exit `0`), `verifier/report.json` written, `0–100` rubric complete |
| **AC 4** | Every check maps to original requirements with explicit pass thresholds | `VERIFICATION_MATRIX.md` + `npm --prefix verifier run test:starter` + `test:mutations` | `starter/` exits `1` (`2/2` smoke, `0/20` combat); `4/4` mutants caught (exit `0`) |
| **AC 5** | Asset/code provenance & MIT license authorizing AI training/evaluation/modification, zero PII/secrets | `LICENSE`, `THIRD_PARTY_NOTICES.md`, `npm --prefix verifier run check:hygiene` | Exit `0` (`0` hygiene, secret, absolute-path, or asset violations) |
