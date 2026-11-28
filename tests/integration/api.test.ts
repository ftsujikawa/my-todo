import { randomBytes, randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { buildApp } from '../../src/app.js';
import { BcryptPasswordHasher } from '../../src/infrastructure/passwords.js';
import { loadLocalEnvironment, testDatabaseUrl } from '../../scripts/test-database.js';

interface Registration {
  user: { id: string; email: string };
  accessToken: string;
}

describe('API with PostgreSQL and Prisma', () => {
  let database: PrismaClient | undefined;
  let app: FastifyInstance | undefined;
  const prefix = `${randomUUID()}-`;
  const password = randomBytes(16).toString('hex');
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
  const email = () => `${prefix}${randomUUID()}@example.com`;

  beforeAll(async () => {
    loadLocalEnvironment();
    const url = testDatabaseUrl(process.env);
    const { createDatabase } = await import('../../src/infrastructure/database.js');
    const { PrismaUserRepository, PrismaTaskRepository } = await import('../../src/infrastructure/repositories.js');
    database = createDatabase(url);
    await database.$connect();
    app = await buildApp({
      users: new PrismaUserRepository(database),
      tasks: new PrismaTaskRepository(database),
      passwords: new BcryptPasswordHasher(),
      jwtSecret: randomBytes(32).toString('hex'),
    });
  });

  afterAll(async () => {
    try {
      await app?.close();
      if (app && database) await database.user.deleteMany({ where: { email: { startsWith: prefix } } });
    } finally {
      await database?.$disconnect();
    }
  });

  function api() {
    if (!app || !database) throw new Error('Integration test setup did not complete.');
    return { app, database };
  }

  async function register(): Promise<Registration> {
    const response = await api().app.inject({ method: 'POST', url: '/auth/register', payload: { email: email(), password } });
    expect(response.statusCode).toBe(201);
    return response.json<Registration>();
  }

  it('persists a hash, logs in and returns only the authenticated user', async () => {
    const { app, database } = api();
    const owner = await register();
    const other = await register();
    const stored = await database.user.findUniqueOrThrow({ where: { id: owner.user.id } });
    expect(stored.passwordHash).not.toBe(password);
    expect(await new BcryptPasswordHasher().verify(password, stored.passwordHash)).toBe(true);
    expect(owner.user).not.toHaveProperty('passwordHash');
    const login = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: owner.user.email.toUpperCase(), password } });
    expect(login.statusCode).toBe(200);
    expect(login.json()).toMatchObject({ user: owner.user, tokenType: 'Bearer', expiresIn: 3600 });
    for (const user of [owner, other]) {
      const response = await app.inject({ url: '/auth/me', headers: bearer(user.accessToken) });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ user: user.user });
    }
  });

  it('returns 409 for a concurrent registration collision', async () => {
    const { app, database } = api();
    const address = email();
    const responses = await Promise.all([address, address.toUpperCase()].map(value => app.inject({
      method: 'POST', url: '/auth/register', payload: { email: value, password },
    })));
    expect(responses.map(response => response.statusCode).sort()).toEqual([201, 409]);
    expect(await database.user.count({ where: { email: address } })).toBe(1);
  });

  it('protects every task operation and preserves data after forbidden access', async () => {
    const { app, database } = api();
    const owner = await register();
    const other = await register();
    const headers = bearer(owner.accessToken);
    const created = await app.inject({ method: 'POST', url: '/tasks', headers, payload: { title: ' Original ' } });
    expect(created.statusCode).toBe(201);
    const task = created.json<{ id: string }>();
    expect(created.json()).toMatchObject({ title: 'Original', status: 'todo' });
    expect(created.json()).not.toHaveProperty('userId');
    const before = await database.task.findUniqueOrThrow({ where: { id: task.id } });
    const url = `/tasks/${task.id}`;
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      const result = await app.inject({ method, url, headers: bearer(other.accessToken), ...(method === 'PATCH' ? { payload: { title: 'Forbidden', status: 'done' } } : {}) });
      expect(result.statusCode).toBe(404);
    }
    expect(await database.task.findUniqueOrThrow({ where: { id: task.id } })).toEqual(before);
    expect((await app.inject({ url: '/tasks', headers: bearer(other.accessToken) })).json()).toEqual({ items: [], page: 1, limit: 20, total: 0 });
    expect((await app.inject({ url, headers })).statusCode).toBe(200);
    const updated = await app.inject({ method: 'PATCH', url, headers, payload: { status: 'done' } });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({ title: 'Original', status: 'done' });
    expect((await app.inject({ method: 'PATCH', url, headers, payload: { title: 'Renamed' } })).json()).toMatchObject({ title: 'Renamed', status: 'done' });
    const removed = await app.inject({ method: 'DELETE', url, headers });
    expect(removed.statusCode).toBe(204);
    expect(removed.body).toBe('');
    expect(await database.task.findUnique({ where: { id: task.id } })).toBeNull();
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      expect((await app.inject({ method, url, headers, ...(method === 'PATCH' ? { payload: { status: 'todo' } } : {}) })).statusCode).toBe(404);
    }
  });

  it('paginates deterministically and does not count other users tasks', async () => {
    const { app, database } = api();
    const owner = await register();
    const other = await register();
    const sharedTime = new Date('2026-01-01T00:00:00Z');
    const ids = Array.from({ length: 5 }, () => randomUUID()).sort().reverse();
    await database.task.createMany({ data: ids.map(id => ({ id, userId: owner.user.id, title: id, createdAt: sharedTime })) });
    await database.task.create({ data: { userId: other.user.id, title: 'Private' } });
    const headers = bearer(owner.accessToken);
    const first = await app.inject({ url: '/tasks?limit=2', headers });
    const second = await app.inject({ url: '/tasks?page=2&limit=2', headers });
    expect(first.json()).toMatchObject({ page: 1, limit: 2, total: 5 });
    expect(first.json<{ items: { id: string }[] }>().items.map(task => task.id)).toEqual(ids.slice(0, 2));
    expect(second.json<{ items: { id: string }[] }>().items.map(task => task.id)).toEqual(ids.slice(2, 4));
    expect((await app.inject({ url: '/tasks?page=4&limit=2', headers })).json()).toEqual({ items: [], page: 4, limit: 2, total: 5 });
    expect((await app.inject({ url: '/tasks?limit=100', headers })).json<{ items: unknown[] }>().items).toHaveLength(5);
  });

  it('rejects authentication failures and revoked users without exposing internals', async () => {
    const { app, database } = api();
    const owner = await register();
    const unknown = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: email(), password } });
    const wrong = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: owner.user.email, password: randomBytes(16).toString('hex') } });
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual(unknown.json());
    for (const token of ['', 'invalid', owner.accessToken + 'x', app.jwt.sign({ sub: owner.user.id }, { expiresIn: -1 })]) {
      expect((await app.inject({ url: '/tasks', headers: bearer(token) })).statusCode).toBe(401);
    }
    await database.user.delete({ where: { id: owner.user.id } });
    expect((await app.inject({ url: '/auth/me', headers: bearer(owner.accessToken) })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/tasks', headers: bearer(owner.accessToken), payload: { title: 'No owner' } })).statusCode).toBe(401);
  });
});
