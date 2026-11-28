import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

export function loadLocalEnvironment() {
  if (existsSync('.env')) loadEnvFile('.env');
}

export function testDatabaseUrl(environment: NodeJS.ProcessEnv): string {
  const message = 'TEST_DATABASE_URL must identify a local PostgreSQL database ending in _test, separate from DATABASE_URL.';
  if (environment.NODE_ENV === 'production' || !environment.TEST_DATABASE_URL) throw new Error(message);
  let target: URL;
  try { target = new URL(environment.TEST_DATABASE_URL); }
  catch { throw new Error(message); }
  const localHosts = ['localhost', '127.0.0.1', '[::1]'];
  if (!['postgres:', 'postgresql:'].includes(target.protocol) || !localHosts.includes(target.hostname) || !/^\/[a-zA-Z0-9_]+_test$/.test(target.pathname)) {
    throw new Error(message);
  }
  if (environment.DATABASE_URL) {
    let development: URL;
    try { development = new URL(environment.DATABASE_URL); }
    catch { throw new Error(message); }
    if (localHosts.includes(development.hostname) && (development.port || '5432') === (target.port || '5432') && development.pathname === target.pathname) {
      throw new Error(message);
    }
  }
  return target.href;
}
