import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const verifierDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(verifierDir, '..');

function parseArgs(argv) {
  const opts = { target: 'solution', coreDir: null, writeReport: true };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--target' && argv[i + 1]) {
      opts.target = argv[++i];
    } else if (argv[i] === '--core-dir' && argv[i + 1]) {
      opts.coreDir = path.resolve(argv[++i]);
    } else if (argv[i] === '--no-report') {
      opts.writeReport = false;
    }
  }
  return opts;
}

const opts = parseArgs(process.argv);
const targetCoreDir =
  opts.coreDir ||
  (opts.target === 'starter'
    ? path.resolve(repoRoot, 'starter/src/core')
    : path.resolve(repoRoot, 'solution/src/core'));

const tmpJson = path.join(
  os.tmpdir(),
  `mecha-arena-vitest-${process.pid}-${Date.now()}.json`
);

const vitestBin = './node_modules/vitest/vitest.mjs';

function exitClean(code) {
  if (fs.existsSync(tmpJson)) {
    try {
      fs.unlinkSync(tmpJson);
    } catch {
      // ignore temp cleanup error
    }
  }
  process.exit(code);
}

const result = spawnSync(
  process.execPath,
  [
    vitestBin,
    'run',
    '--reporter=verbose',
    '--reporter=json',
    `--outputFile=${tmpJson}`,
  ],
  {
    cwd: verifierDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      CI: '1',
      MECHA_TARGET_CORE_DIR: targetCoreDir,
    },
  }
);

if (!fs.existsSync(tmpJson)) {
  console.error(`[verifier:${opts.target}] Vitest JSON output was not produced.`);
  exitClean(result.status || 1);
}

const raw = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
const assertions = [];
for (const suite of raw.testResults || []) {
  for (const a of suite.assertionResults || []) {
    const title = a.title || '';
    const idMatch = title.match(/\b(T-\d{2})\b/);
    const id = idMatch ? idMatch[1] : title;
    const category = title.includes('[Smoke]') ? 'smoke' : 'combat';
    assertions.push({
      id,
      category,
      title,
      status: a.status,
    });
  }
}

const total = assertions.length;
const passed = assertions.filter((t) => t.status === 'passed').length;
const failed = total - passed;
const smokeTotal = assertions.filter((t) => t.category === 'smoke').length;
const smokePassed = assertions.filter(
  (t) => t.category === 'smoke' && t.status === 'passed'
).length;
const combatTotal = assertions.filter((t) => t.category === 'combat').length;
const combatPassed = assertions.filter(
  (t) => t.category === 'combat' && t.status === 'passed'
).length;

const isPassed = (id) =>
  assertions.some((t) => t.id === id && t.status === 'passed');

const report = {
  total,
  passed,
  failed,
  smoke_total: smokeTotal,
  smoke_passed: smokePassed,
  combat_total: combatTotal,
  combat_passed: combatPassed,
  match_winner: isPassed('T-18') ? 'P1' : null,
  parry_verified: isPassed('T-15') && isPassed('T-16'),
  combo_scaling_verified: isPassed('T-12') && isPassed('T-13'),
  dash_iframes_verified: isPassed('T-17'),
  clean_rematch_verified: isPassed('T-22'),
  tests: assertions.map(({ id, category, status }) => ({ id, category, status })),
};

console.log(
  `\n[verifier:${opts.target}] Smoke: ${smokePassed}/${smokeTotal} PASS | Combat: ${combatPassed}/${combatTotal} PASS | Total: ${passed}/${total} PASS`
);

if (opts.target === 'solution' && opts.writeReport) {
  const reportPath = path.resolve(verifierDir, 'report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`[verifier:solution] Wrote verifier/report.json (match_winner=${report.match_winner}, parry_verified=${report.parry_verified})`);
}

if (opts.target === 'starter') {
  if (smokePassed !== 2 || combatPassed !== 0 || total !== 22) {
    console.error(
      `[verifier:starter] Unexpected starter baseline counts (expected smoke 2/2, combat 0/20).`
    );
    exitClean(2);
  }
  exitClean(1);
}

if (passed === 22 && failed === 0 && result.status === 0) {
  exitClean(0);
}
exitClean(result.status || 1);
