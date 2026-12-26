# Mecha Arena (`机甲角斗场`) — Three.js 2.5D Side-Scrolling Fighter Benchmark

**Mecha Arena** is a self-contained, MIT-licensed **Hard-difficulty Three.js (`0.172.0`) 2.5D Side-Scrolling Fighting Game** benchmark designed for AI coding-agent training, evaluation, and reproducible game-engineering verification.

It provides a complete task specification ([`TASK.md`](./TASK.md)), a compilable Three.js starter scaffold with procedural articulated mecha rigs ([`starter/`](./starter)), a complete playable reference implementation ([`solution/`](./solution)) with a clean unified diff ([`patch.diff`](./patch.diff)), an independent 22-test 60Hz deterministic Vitest verification & mutation suite ([`verifier/`](./verifier)), and an Agent/human playtest rubric ([`PLAYTEST_RUBRIC.md`](./PLAYTEST_RUBRIC.md)).

---

## 1. Environment & Pinned Stack

- **Declared Runtime Compatibility (`engines`)**: `Node.js >= 20.18.0`, `npm >= 10.0.0` (uses standard ES2022 + built-in Node ESM modules `node:fs`, `node:path`, `node:child_process`, `node:os` with Vite/Vitest TS loading; zero native C++ addons)
- **Verified Clean-Clone Test Environment**: Verified end-to-end on **`Node.js v24.21.0`** and **`npm 11.19.0`** (Windows 11 x64 + headless Chromium WebGL)
- **Pinned Packages** (pure JS/TS, zero native compilation, zero external assets/keys):
  - `three@0.172.0`, `@types/three@0.172.0`
  - `vite@6.2.0`, `typescript@5.8.2`
  - `vitest@3.0.9`
- **Build Artifacts Note (`dist/`)**: `starter/dist/` and `solution/dist/` are generated locally at build time via `npm --prefix starter run build` and `npm --prefix solution run build` and are intentionally excluded from Git tracking via `.gitignore`.

---

## 2. Repository Structure

```text
.
├── TASK.md                    # Original combat & Three.js engineering requirements (REQ-01..REQ-08)
├── PLAYTEST_RUBRIC.md         # Controls (A/D/W/J/K/L/U/P/R), 5 playtest flows & 0-100 scoring rubric
├── VERIFICATION_MATRIX.md     # 1-to-1 REQ <-> T-01..22 <-> Mutants M1..M4 <-> Rubric mapping
├── DESIGN_CHANGELOG.md        # 3-iteration frame data, 4f parry feel & AI balancing changelog
├── AI_TRAJECTORY.md           # Development trajectory & playtest defect-resolution notes
├── LICENSE                    # MIT License (explicitly covers AI training, evaluation & modification)
├── THIRD_PARTY_NOTICES.md     # Dependency license table & 100% original procedural asset provenance
├── patch.diff                 # Clean unified git diff from starter/ to solution/
├── starter/                   # Buildable Vite + TS + Three.js arena/mecha scaffold (combat stubs left blank)
├── solution/                  # Complete playable 2.5D fighter (60Hz core + Three.js VFX + WebAudio SFX)
└── verifier/                  # 22 Vitest 60Hz tests, report.json generator, 4 mutants & hygiene audit
```

---

## 3. Reproducible Verification Pipeline (Clean Clone)

Run the following commands in order from the repository root:

```bash
# 1. Environment & commit check
git rev-parse HEAD && node -v && npm -v

# 2. Starter build (exit 0) & baseline verification (expected exit 1: 2/2 smoke PASS, 0/20 combat PASS)
npm --prefix starter ci && npm --prefix starter run build && npm --prefix verifier ci && npm --prefix verifier run test:starter

# 3. Reference solution install & production build (exit 0)
npm --prefix solution ci && npm --prefix solution run build

# 4. Reference solution deterministic verification (exit 0: 22/22 PASS, writes verifier/report.json)
npm --prefix verifier run test:solution

# 5. Anti-cheat negative mutation verification (exit 0: 4/4 mutants M1..M4 caught, writes verifier/mutations-report.json)
npm --prefix verifier run test:mutations

# 6. Reproducible 60Hz playtest trajectory & rubric snapshot log (exit 0: 5/5 flows verified, writes verifier/playtest-log.json)
npm --prefix verifier run playtest:log

# 7. License, provenance, matrix-sync & data hygiene audit (exit 0: 0 violations)
npm --prefix verifier run check:hygiene
```

---

## 4. Playable Browser Preview (`solution/`)

```bash
npm --prefix solution run preview -- --host 127.0.0.1 --port 4173
```

### Controls (`P1: VANGUARD-01` vs `P2: NEMESIS-09 AI`)
- `Enter`: Start Match from Title Screen
- `A` / `D` (`ArrowLeft` / `ArrowRight`): Walk Left / Right (`x in [-10, 10]`)
- Hold Away (`> 4f`): **Directional Guard** (`75%` damage reduction + shield dome + pushback)
- Press Away (`<= 4f` before impact): **Timed Parry** (`0` damage, `+25` meter, `24f` attacker stagger)
- Double-tap `A`/`D` or `Shift`: **Tactical Dash** (`8f` invulnerability frames)
- `W` (`Space` / `ArrowUp`): **Jump** (`30 m/s^2` gravity)
- `J`: **Jab** (`4f / 3f / 7f`, `8 dmg`) -> cancels on hit into `K`
- `K`: **Heavy** (`10f / 4f / 14f`, `18 dmg`) -> cancels on hit into `L` or `U`
- `L`: **Launcher** (`8f / 4f / 12f`, `12 dmg` + vertical launch)
- `U`: **Overdrive Special** (`12f / 6f / 16f`, `32 dmg`, consumes `100` meter)
- `P`: Pause / Resume
- `R`: Clean Restart / Rematch

---

## 5. License & Provenance

Released under the [MIT License](./LICENSE). All game logic, frame tables, Three.js procedural 3D mecha/arena geometries, and WebAudio synthesized sound routines are 100% original works with zero proprietary or copyrighted external assets. See [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) for full dependency notices.
