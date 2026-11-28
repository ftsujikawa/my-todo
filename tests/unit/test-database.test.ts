import { expect, it } from 'vitest';
import { testDatabaseUrl } from '../../scripts/test-database.js';

it('only allows a separate, explicitly configured local test database', () => {
  expect(testDatabaseUrl({ TEST_DATABASE_URL: 'postgresql://localhost/tasks_test' })).toBe('postgresql://localhost/tasks_test');
  expect(testDatabaseUrl({ TEST_DATABASE_URL: 'postgres://127.0.0.1/tasks_test', DATABASE_URL: 'postgresql://localhost/tasks_dev' })).toBe('postgres://127.0.0.1/tasks_test');
  for (const environment of [
    {},
    { TEST_DATABASE_URL: 'invalid' },
    { TEST_DATABASE_URL: 'postgresql://localhost/tasks' },
    { TEST_DATABASE_URL: 'postgresql://remote.example/tasks_test' },
    { TEST_DATABASE_URL: 'https://localhost/tasks_test' },
    { TEST_DATABASE_URL: 'postgresql://localhost/tasks_test', NODE_ENV: 'production' },
    { TEST_DATABASE_URL: 'postgresql://127.0.0.1/tasks_test', DATABASE_URL: 'postgresql://localhost:5432/tasks_test?schema=public' },
  ]) {
    expect(() => testDatabaseUrl(environment)).toThrow('TEST_DATABASE_URL must identify');
  }
});
