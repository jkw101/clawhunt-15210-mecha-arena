# Design Changelog — Mecha Arena (`v0.1` -> `v1.0`)

This document records the three iterative balancing and feel revisions conducted while evolving **Mecha Arena** from its initial frame-table prototype into the final Hard-difficulty 2.5D fighting benchmark.

---

## Iteration 1 (`v0.1` -> `v0.4`): True-Combo Spacing & Forward Lunge Calibration

### Observation During Early Frame Replay
- In the initial `v0.1` frame table, `Jab` (`4f/3f/7f`) inflicted `12f` hitstun and `1.6m` instant knockback, while `Heavy` (`10f/4f/14f`) remained stationary at startup.
- **Defect**: Canceling `Jab -> Heavy` on frame 8 left only `9f` of remaining hitstun (allowing the defender to block `Heavy` by `1f`!) and pushed the defender outside `Heavy`'s `2.3m` reach whenever `Jab` connected at mid-range (`> 1.3m`).

### Design Adjustment
1. Tuned `Jab` hitstun to `16f` and moderated ground knockback slide (`0.45m`), while adding a controlled forward startup step on `Heavy` (`+0.35m`), `Launcher` (`+0.35m`), and `Overdrive Special` (`+0.50m` lunge with `3.6m` energy lance reach).
2. Added a `6f` cancel input buffer active during `4f` hitstop so players pressing `K` during `Jab`'s freeze frame seamlessly transition into `Heavy` on the first post-hitstop tick.
3. **Result**: `Jab -> Heavy -> Launcher` and `Jab -> Heavy -> Special` became reliable true 3-hit combos from standard close combat range (`1.0m–1.8m`), while whiffed pokes still remain punishable across their full `7f–16f` recovery windows.

---

## Iteration 2 (`v0.4` -> `v0.7`): Separating Directional Guard from the `4f` Timed Parry Window

### Observation During Playtesting
- Early prototypes used a dedicated parry button, which encouraged low-risk parry mashing instead of classic 2.5D side-scrolling directional defense, or allowed holding back early to accidentally trigger parry.

### Design Adjustment
1. Unified defense onto directional back-hold (`backHoldFrames` incremented only while grounded, actionable, and holding away from the opponent):
   - **`1 <= backHoldFrames <= 4` (`~67ms` at 60Hz)**: Triggers **Timed Parry** (`0` damage, `+25` meter, electric gold shockwave ring + resonant WebAudio chime, `4f` hitstop, and immediate `24f` `STAGGER` on the attacker).
   - **`backHoldFrames >= 5`**: Transitions seamlessly into **Directional Guard** (`75%` damage reduction / `25%` chip damage, translucent cyan hexagonal barrier mesh, blockstun, and horizontal guard pushback without launch).
2. **Result**: Holding back passively protects against aerial launches and heavy bursts at the cost of `25%` chip damage, whereas deliberately timing a `<= 4f` back-tap turns opponent aggression into meter advantage and a guaranteed full `3`-hit counter-combo.

---

## Iteration 3 (`v0.7` -> `v1.0`): Combo Damage Scaling, Dash Vulnerability & Deterministic AI Pacing

### Observation During Full Best-of-3 Matches
- Unscaled `Jab (8) + Heavy (18) + Special (32) = 58` damage deleted nearly `60%` HP in one touch, making rounds overly volatile.
- Continuous invincible dashing without recovery frames allowed indefinite stalling.
- Random-number AI (`Math.random()`) caused flaky replay divergence across test runs.

### Design Adjustment
1. **3-Stage Combo Scaling (`1.0x -> 0.85x -> 0.70x`)**: Applied diminishing multipliers across continuous hitstun chains (`Jab -> Heavy -> Launcher` deals `8 + 15.3 + 8.4 = 31.7` damage; `Jab -> Heavy -> Overdrive Special` deals `8 + 15.3 + 22.4 = 45.7` damage), rewarding meter investment without two-touching from full HP.
2. **Dash `8f` i-Frames + `4f` Vulnerable Tail (`12f` total)**: Restricted invulnerability strictly to dash ticks `1..8` (`iFrames: 8..1`), leaving ticks `9..12` (`iFrames: 0`) punishable if a player dashes Recklessly into multi-active moves like `Overdrive Special` (`6f` active).
3. **100% Deterministic Multi-State AI (`aiBrain.ts`)**: Replaced RNG with deterministic frame-phase tactical evaluation (`APPROACH`, `DEFEND`, `PUNISH`, `COMBO`, `OVERDRIVE`), guaranteeing bit-identical 60Hz replays in `verifier/` while delivering an engaging arcade duel in browser playtests.
