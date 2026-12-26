import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const verifierDir = path.resolve(__dirname, '..');
const solutionCoreDir = path.resolve(verifierDir, '../solution/src/core');
const vitestBin = path.resolve(verifierDir, 'node_modules/vitest/vitest.mjs');

const MUTANTS = [
  {
    id: 'M1',
    name: 'multi_hit_single_attack',
    description: 'Bypass attackInstanceId single-hit guard so one swing hits across multiple active frames',
    file: 'combatCore.ts',
    apply(src) {
      const target = 'defender.lastResolvedAttackId === attacker.attackInstanceId';
      if (!src.includes(target)) {
        throw new Error(`M1 target anchor not found: ${target}`);
      }
      return src.replace(target, 'false /* MUTANT_M1 */');
    },
  },
  {
    id: 'M2',
    name: 'broken_parry_window',
    description: 'Break 4f timed parry window boundary so sustained guard auto-parries unconditionally',
    file: 'combatCore.ts',
    apply(src) {
      const target = 'defender.backHoldFrames <= PARRY_WINDOW_FRAMES';
      if (!src.includes(target)) {
        throw new Error(`M2 target anchor not found: ${target}`);
      }
      return src.replace(target, 'defender.backHoldFrames <= 999 /* MUTANT_M2 */');
    },
  },
  {
    id: 'M3',
    name: 'special_zero_meter',
    description: 'Disable 100-meter requirement on Overdrive Special so it fires at 0 meter',
    file: 'combatCore.ts',
    apply(src) {
      const target = 'fighter.meter < spec.meterCost';
      if (!src.includes(target)) {
        throw new Error(`M3 target anchor not found: ${target}`);
      }
      return src.replace(target, 'false /* MUTANT_M3 */');
    },
  },
  {
    id: 'M4',
    name: 'dirty_rematch_state',
    description: 'Leak previous match HP and round score across resetMatch / rematch',
    file: 'combatCore.ts',
    apply(src) {
      const fnAnchor = 'export function resetMatch(state: MatchState, skipToFighting = false): MatchState {';
      const idx = src.indexOf(fnAnchor);
      if (idx === -1) {
        throw new Error(`M4 target anchor not found: ${fnAnchor}`);
      }
      const head = src.slice(0, idx);
      const tail = src
        .slice(idx)
        .replace('p1RoundsWon: 0,', 'p1RoundsWon: state.p1RoundsWon, /* MUTANT_M4 */')
        .replace(
          "p1: createFighterState('P1'),",
          "p1: { ...createFighterState('P1'), hp: state.p1.hp }, /* MUTANT_M4_HP */"
        );
      return head + tail;
    },
  },
];

let caughtCount = 0;
const summaryRows = [];

console.log('=== Mecha Arena Anti-Cheat Negative Mutation Suite (4 Mutants) ===\n');

for (const mutant of MUTANTS) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `mecha-mutant-${mutant.id}-`));
  const tmpJson = path.join(tmpDir, 'vitest.json');
  const tmpCore = path.join(tmpDir, 'core');

  try {
    fs.cpSync(solutionCoreDir, tmpCore, { recursive: true });
    const targetFile = path.join(tmpCore, mutant.file);
    const original = fs.readFileSync(targetFile, 'utf8');
    const mutated = mutant.apply(original);
    if (mutated === original) {
      throw new Error(`Mutant ${mutant.id} produced no source change.`);
    }
    fs.writeFileSync(targetFile, mutated, 'utf8');

    const res = spawnSync(
      process.execPath,
      [vitestBin, 'run', '--reporter=json', `--outputFile=${tmpJson}`],
      {
        cwd: verifierDir,
        stdio: 'pipe',
        env: {
          ...process.env,
          CI: '1',
          MECHA_TARGET_CORE_DIR: tmpCore,
        },
      }
    );

    const failedIds = [];
    if (fs.existsSync(tmpJson)) {
      const parsed = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
      for (const suite of parsed.testResults || []) {
        for (const a of suite.assertionResults || []) {
          if (a.status === 'failed') {
            const m = (a.title || '').match(/\b(T-\d{2})\b/);
            failedIds.push(m ? m[1] : a.title);
          }
        }
      }
    }

    const caught = res.status !== 0 && failedIds.length > 0;
    if (caught) {
      caughtCount += 1;
      console.log(
        `[PASS] ${mutant.id} (${mutant.name}): CAUGHT by [${failedIds.join(', ')}] — ${mutant.description}`
      );
    } else {
      console.error(
        `[FAIL] ${mutant.id} (${mutant.name}): SURVIVED! Anti-cheat test gap detected.`
      );
    }
    summaryRows.push({
      id: mutant.id,
      name: mutant.name,
      description: mutant.description,
      caught,
      caught_by: failedIds,
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const mutationsReport = {
  total_mutants: MUTANTS.length,
  caught_mutants: caughtCount,
  passed: caughtCount === MUTANTS.length,
  mutants: summaryRows,
};
const reportPath = path.resolve(verifierDir, 'mutations-report.json');
fs.writeFileSync(reportPath, JSON.stringify(mutationsReport, null, 2) + '\n', 'utf8');

console.log(`\n[mutations] Summary: ${caughtCount}/${MUTANTS.length} anti-cheat mutants caught. Wrote verifier/mutations-report.json`);
if (caughtCount !== MUTANTS.length) {
  process.exit(1);
}
process.exit(0);
