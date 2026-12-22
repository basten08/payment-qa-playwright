// Runs the suite once per known defect. The suite must fail each time;
// a defect that slips through means a gap in the tests.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const DEFECTS = [
  'double-debit', 'fee-not-charged', 'no-reversal', 'limit-off-by-one',
  'cross-customer-read', 'no-lockout', 'new-key-on-retry', 'unescaped-note',
];
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const run = (defect) => {
  const { stdout } = spawnSync(
    process.execPath,
    [cli, 'test', '--project=api', '--project=chromium', '--reporter=json', '--retries=0', '--trace=off'],
    { env: { ...process.env, DEFECT: defect, PORT: '4174' }, encoding: 'utf8', maxBuffer: 1e8 },
  );
  const failed = [];
  let total = 0;
  const walk = (suite) => {
    suite.suites?.forEach(walk);
    for (const spec of suite.specs ?? []) {
      total += 1;
      if (!spec.ok) failed.push(spec.title.split(' ')[0]);
    }
  };
  const report = JSON.parse(stdout);
  report.suites.forEach(walk);
  if (total === 0 || report.errors.length) throw new Error(`Suite did not run: ${JSON.stringify(report.errors)}`);
  return [...new Set(failed)];
};

const baseline = run('');
if (baseline.length) {
  console.error(`Suite fails without any defect: ${baseline.join(', ')}`);
  process.exit(1);
}
let missed = 0;
for (const defect of DEFECTS) {
  const failed = run(defect);
  if (!failed.length) missed += 1;
  console.log(`${failed.length ? 'CAUGHT' : 'MISSED'}  ${defect.padEnd(20)} ${failed.join(', ')}`);
}
console.log(`\n${DEFECTS.length - missed} of ${DEFECTS.length} defects caught`);
process.exit(missed ? 1 : 0);
