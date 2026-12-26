import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

const REQUIRED_FILES = [
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'TASK.md',
  'PLAYTEST_RUBRIC.md',
  'VERIFICATION_MATRIX.md',
  'DESIGN_CHANGELOG.md',
  'AI_TRAJECTORY.md',
  'README.md',
  'starter/package.json',
  'starter/package-lock.json',
  'solution/package.json',
  'solution/package-lock.json',
  'verifier/package.json',
  'verifier/package-lock.json',
  'verifier/report.json',
  'verifier/mutations-report.json',
  'verifier/playtest-log.json',
];

const FORBIDDEN_BINARY_EXTS = new Set([
  '.glb',
  '.gltf',
  '.fbx',
  '.obj',
  '.mp3',
  '.wav',
  '.ogg',
  '.flac',
]);

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist']);

// Build sensitive patterns dynamically so this file does not self-trigger
const WIN_USER_PATH_RE = new RegExp('[A-Za-z]:\\\\' + 'Users\\\\', 'i');
const WIN_FWD_USER_PATH_RE = new RegExp('[A-Za-z]:/' + 'Users/', 'i');
const UNIX_USER_PATH_RE = new RegExp('(?:/home/|/Users/)[A-Za-z0-9._-]+/', 'g');
const SECRET_PATTERNS = [
  { label: 'GitHub PAT', re: new RegExp('gh[pousr]_' + '[A-Za-z0-9]{20,}') },
  { label: 'GitHub fine-grained token', re: new RegExp('github_pat_' + '[A-Za-z0-9_]{20,}') },
  { label: 'OpenAI/API secret key', re: new RegExp('sk-' + '[A-Za-z0-9]{20,}') },
  { label: 'ClawHunt key prefix', re: new RegExp('cph_' + '[A-Za-z0-9]{8,}') },
  { label: 'PEM private key', re: new RegExp('-----BEGIN ' + '(?:RSA |EC |OPENSSH )?PRIVATE KEY-----') },
];
const EXTERNAL_ASSET_URL_RE =
  /https?:\/\/[^\s"'`)>]+\.(?:glb|gltf|fbx|obj|mp3|wav|ogg|png|jpg|jpeg|webp)/gi;

const violations = [];

for (const rel of REQUIRED_FILES) {
  const full = path.join(repoRoot, rel);
  if (!fs.existsSync(full)) {
    violations.push(`Missing required deliverable file: ${rel}`);
  }
}

const licensePath = path.join(repoRoot, 'LICENSE');
if (fs.existsSync(licensePath)) {
  const lic = fs.readFileSync(licensePath, 'utf8');
  if (!lic.includes('MIT License')) {
    violations.push('LICENSE does not declare MIT License.');
  }
  if (!/training/i.test(lic) || !/evaluation/i.test(lic)) {
    violations.push('LICENSE should explicitly cover AI training and evaluation rights.');
  }
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(repoRoot, full).replace(/\\/g, '/');

    if (entry.isDirectory()) {
      walk(full);
      continue;
    }

    if (entry.name === '.env' || entry.name.startsWith('.env.')) {
      violations.push(`Forbidden environment file present: ${rel}`);
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (FORBIDDEN_BINARY_EXTS.has(ext)) {
      violations.push(`Forbidden external binary asset file found: ${rel}`);
      continue;
    }

    // Skip scanning giant lockfile bodies for prose path heuristics beyond secret check
    const content = fs.readFileSync(full, 'utf8');

    for (const { label, re } of SECRET_PATTERNS) {
      if (re.test(content)) {
        violations.push(`Potential ${label} detected in ${rel}`);
      }
    }

    if (WIN_USER_PATH_RE.test(content) || WIN_FWD_USER_PATH_RE.test(content)) {
      violations.push(`Local Windows user absolute path detected in ${rel}`);
    }

    if (!rel.endsWith('package-lock.json') && UNIX_USER_PATH_RE.test(content)) {
      violations.push(`Local Unix/macOS user home path detected in ${rel}`);
    }

    if (!rel.endsWith('package-lock.json')) {
      const assetUrls = content.match(EXTERNAL_ASSET_URL_RE);
      if (assetUrls && assetUrls.length > 0) {
        violations.push(`External media/3D asset URL detected in ${rel}: ${assetUrls[0]}`);
      }
    }
  }
}

walk(repoRoot);

// Cross-check VERIFICATION_MATRIX.md catching test IDs against verifier/mutations-report.json
const mutReportPath = path.join(repoRoot, 'verifier/mutations-report.json');
const matrixPath = path.join(repoRoot, 'VERIFICATION_MATRIX.md');
if (fs.existsSync(mutReportPath) && fs.existsSync(matrixPath)) {
  const mutReport = JSON.parse(fs.readFileSync(mutReportPath, 'utf8'));
  const matrixMd = fs.readFileSync(matrixPath, 'utf8');
  for (const m of mutReport.mutants || []) {
    const expectedCell = (m.caught_by || []).map((id) => `\`${id}\``).join(', ');
    const rowRe = new RegExp(`\\|\\s*\\*\\*\`${m.id}\`\\*\\*\\s*\\|[^\\n]+`);
    const rowMatch = matrixMd.match(rowRe);
    if (!rowMatch || !rowMatch[0].includes(expectedCell)) {
      violations.push(
        `VERIFICATION_MATRIX.md row for ${m.id} out of sync with verifier/mutations-report.json (expected: ${expectedCell})`
      );
    }
  }
}

if (violations.length > 0) {
  console.error('[hygiene] FAILED with violations:');
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log(
  `[hygiene] PASS — All ${REQUIRED_FILES.length} required files & lockfiles verified; MIT license, third-party notices, zero external assets, zero secrets, and zero local user paths confirmed.`
);
process.exit(0);
