import { randomBytes } from 'node:crypto';
import { Writable } from 'node:stream';
import { expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { BcryptPasswordHasher } from '../../src/infrastructure/passwords.js';
import { MemoryTasks, MemoryUsers } from '../helpers/memory.js';

it('keeps credentials, tokens, query strings and unmatched paths out of access logs', async () => {
  let logs = '';
  const logStream = new Writable({
    write(chunk, _encoding, callback) { logs += String(chunk); callback(); },
  });
  const jwtSecret = randomBytes(32).toString('hex');
  const password = randomBytes(16).toString('hex');
  const querySecret = randomBytes(16).toString('hex');
  const pathSecret = randomBytes(16).toString('hex');
  const users = new MemoryUsers();
  const app = await buildApp({ users, tasks: new MemoryTasks(), passwords: new BcryptPasswordHasher(), jwtSecret, logger: true, logStream });
  try {
    const registered = await app.inject({ method: 'POST', url: '/auth/register', payload: { email: 'logging@example.com', password } });
    expect(registered.statusCode).toBe(201);
    const { accessToken, user } = registered.json<{ accessToken: string; user: { id: string } }>();
    const stored = await users.findById(user.id);
    expect(stored).not.toBeNull();
    expect((await app.inject({ method: 'POST', url: '/auth/login', payload: { email: user.id + '@example.com', password } })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: `/auth/login?password=${querySecret}&token=${accessToken}`, payload: { email: 'logging@example.com', password } })).statusCode).toBe(400);
    expect((await app.inject({ url: '/auth/me', headers: { authorization: `Bearer ${accessToken}` } })).statusCode).toBe(200);
    expect((await app.inject({ url: `/unknown/${pathSecret}` })).statusCode).toBe(404);
    const lines = logs.trim().split('\n').map(line => JSON.parse(line) as { req?: { method: string; url: string } });
    expect(lines.some(line => line.req?.url === '/auth/login')).toBe(true);
    expect(lines.some(line => line.req?.url === '/auth/me')).toBe(true);
    for (const secret of [jwtSecret, password, querySecret, pathSecret, accessToken, stored!.passwordHash]) expect(logs).not.toContain(secret);
    expect(logs).not.toContain('logging@example.com');
  } finally {
    await app.close();
  }
});
