import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { loadLocalEnvironment, testDatabaseUrl } from './test-database.js';

try {
  loadLocalEnvironment();
  const url = testDatabaseUrl(process.env);
  const require = createRequire(import.meta.url);
  const cli = join(dirname(require.resolve('prisma/package.json')), 'build/index.js');
  const result = spawnSync(process.execPath, [cli, 'migrate', 'deploy', '--config', 'prisma7.config.ts'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'inherit',
  });
  process.exitCode = result.status ?? 1;
} catch {
  console.error('Test migration failed. Set a separate local TEST_DATABASE_URL ending in _test and install Prisma 7.10.1.');
  process.exitCode = 1;
}
