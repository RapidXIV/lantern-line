// Runs the four checks. Node 24 on this PC sometimes kills a tool with an access
// violation, or corrupts a load so a name like "diaag" appears inside TypeScript.
// A normal failure exits 1 and is not retried. A dead process is tried again.
import { spawnSync } from 'node:child_process';

const steps = [
  ['node_modules/typescript/lib/tsc.js', ['--noEmit']],
  ['node_modules/eslint/bin/eslint.js', ['.']],
  ['node_modules/tsx/dist/cli.mjs', ['scripts/lint-keys.ts']],
  ['node_modules/vitest/vitest.mjs', ['run']],
];

function run(script, args) {
  const result = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit' });
  return result.status;
}

for (const [script, args] of steps) {
  let code = run(script, args);
  let tries = 1;
  while (code !== 0 && code !== 1 && tries < 4) {
    console.error(`\n${script} died before it could finish (exit ${code}). Trying again.\n`);
    code = run(script, args);
    tries += 1;
  }
  if (code !== 0) process.exit(code === null ? 1 : code);
}
