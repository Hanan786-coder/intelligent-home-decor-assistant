// Next is installed in the web workspace while eslint-config-next can be hoisted.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const cli = path.join(path.dirname(require.resolve('eslint/package.json')), 'bin/eslint.js');
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, NODE_PATH: [path.join(import.meta.dirname, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter) },
});
process.exitCode = result.status ?? 1;
