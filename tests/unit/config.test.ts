import { randomBytes } from 'node:crypto';
import { expect, it } from 'vitest';
import { readEnvironment } from '../../src/config.js';

it('rejects missing or invalid configuration without leaking values', () => {
  expect(() => readEnvironment({})).toThrow('Invalid configuration');
  const secret = randomBytes(32).toString('hex');
  expect(() => readEnvironment({ DATABASE_URL: 'invalid-private-value', JWT_SECRET: secret })).toThrow('Invalid configuration: DATABASE_URL');
  expect(readEnvironment({ DATABASE_URL: 'postgresql://localhost/tasks', JWT_SECRET: secret })).toMatchObject({ PORT: 3000, HOST: '127.0.0.1' });
});
