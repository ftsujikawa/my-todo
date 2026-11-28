import { randomBytes, randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.js';
import { BcryptPasswordHasher } from '../../src/infrastructure/passwords.js';
import { MemoryTasks, MemoryUsers } from '../helpers/memory.js';

describe('HTTP API with in-memory repositories', () => {
  let users: MemoryUsers;
  let app: Awaited<ReturnType<typeof buildApp>>;
  const password = randomBytes(12).toString('hex');
  const credentials = (email = 'user@example.com') => ({ email, password });
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
  async function register(email = 'user@example.com') {
    const response = await app.inject({ method: 'POST', url: '/auth/register', payload: credentials(email) });
    expect(response.statusCode).toBe(201);
    return response.json<{ user: { id: string; email: string }; accessToken: string }>();
  }
  beforeEach(async () => {
    users = new MemoryUsers();
    app = await buildApp({ users, tasks: new MemoryTasks(), passwords: new BcryptPasswordHasher(), jwtSecret: randomBytes(32).toString('hex') });
  });
  afterEach(async () => { vi.restoreAllMocks(); await app.close(); });

  it('registers, hashes, logs in, isolates current users, and rejects deleted users', async () => {
    const first = await register(' FIRST@example.com ');
    const second = await register('second@example.com');
    const stored = await users.findById(first.user.id);
    expect(stored?.passwordHash).not.toBe(password);
    expect(await new BcryptPasswordHasher().verify(password, stored!.passwordHash)).toBe(true);
    expect(first.user).not.toHaveProperty('passwordHash');
    const login = await app.inject({ method: 'POST', url: '/auth/login', payload: credentials('FIRST@example.com') });
    expect(login.statusCode).toBe(200);
    expect(login.json()).toMatchObject({ tokenType: 'Bearer', expiresIn: 3600 });
    for (const result of [first, second]) {
      const response = await app.inject({ url: '/auth/me', headers: bearer(result.accessToken) });
      expect(response.json()).toMatchObject({ user: result.user });
    }
    const duplicate = await app.inject({ method: 'POST', url: '/auth/register', payload: credentials('first@example.com') });
    expect(duplicate.statusCode).toBe(409);
    const wrong = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'first@example.com', password: 'wrong-password' } });
    const missing = await app.inject({ method: 'POST', url: '/auth/login', payload: credentials('missing@example.com') });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toEqual(missing.json());
    users.records.delete(first.user.id);
    expect((await app.inject({ url: '/auth/me', headers: bearer(first.accessToken) })).statusCode).toBe(401);
  });

  it('rejects missing, malformed, tampered and expired JWTs on every protected route', async () => {
    const user = await register();
    const expired = app.jwt.sign({ sub: user.user.id }, { expiresIn: -1 });
    for (const [index, token] of ['', 'invalid', user.accessToken + 'x', expired, app.jwt.sign({ sub: 'invalid' })].entries()) {
      for (const [method, url] of [['GET', '/auth/me'], ['GET', '/tasks'], ['POST', '/tasks'], ['GET', `/tasks/${randomUUID()}`], ['PATCH', `/tasks/${randomUUID()}`], ['DELETE', `/tasks/${randomUUID()}`]] as const) {
        expect((await app.inject({ method, url, headers: bearer(token) })).statusCode, `${method} ${url} token case ${index}`).toBe(401);
      }
    }
  });

  it('issues signed HS256 tokens for registration and login with a one-hour lifetime', async () => {
    const owner = await register();
    const login = await app.inject({ method: 'POST', url: '/auth/login', payload: credentials() });
    expect(login.statusCode).toBe(200);
    for (const accessToken of [owner.accessToken, login.json<{ accessToken: string }>().accessToken]) {
      const verified = app.jwt.verify<{ sub: string; iat: number; exp: number }>(accessToken);
      expect(verified.sub).toBe(owner.user.id);
      expect(verified.exp - verified.iat).toBe(3600);
      const encodedHeader = accessToken.split('.')[0];
      expect(encodedHeader).toBeDefined();
      expect(JSON.parse(Buffer.from(encodedHeader!, 'base64url').toString('utf8'))).toMatchObject({ alg: 'HS256' });
    }
    const wrongAlgorithm = app.jwt.sign({ sub: owner.user.id }, { algorithm: 'HS384' });
    expect((await app.inject({ url: '/auth/me', headers: bearer(wrongAlgorithm) })).statusCode).toBe(401);
  });

  it('creates, reads, updates and deletes tasks without cross-user access', async () => {
    const owner = await register();
    const other = await register('other@example.com');
    const headers = bearer(owner.accessToken);
    const created = await app.inject({ method: 'POST', url: '/tasks', headers, payload: { title: ' Task ' } });
    expect(created.statusCode).toBe(201);
    const task = created.json<{ id: string; title: string; status: string }>();
    expect(task).toMatchObject({ title: 'Task', status: 'todo' });
    expect(task).not.toHaveProperty('userId');
    const url = `/tasks/${task.id}`;
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      const response = await app.inject({ method, url, headers: bearer(other.accessToken), ...(method === 'PATCH' ? { payload: { title: 'Hacked' } } : {}) });
      expect(response.statusCode).toBe(404);
    }
    expect((await app.inject({ url: '/tasks', headers: bearer(other.accessToken) })).json()).toMatchObject({ items: [], total: 0 });
    expect((await app.inject({ url, headers })).json()).toEqual(task);
    expect((await app.inject({ method: 'PATCH', url, headers, payload: { status: 'done' } })).json()).toMatchObject({ title: 'Task', status: 'done' });
    expect((await app.inject({ method: 'PATCH', url, headers, payload: { title: 'Renamed' } })).json()).toMatchObject({ title: 'Renamed', status: 'done' });
    const deleted = await app.inject({ method: 'DELETE', url, headers });
    expect(deleted.statusCode).toBe(204);
    expect(deleted.body).toBe('');
    expect((await app.inject({ url, headers })).statusCode).toBe(404);
  });

  it('validates bodies, UUIDs, unknown fields and pagination', async () => {
    for (const payload of [{ email: 'invalid', password }, { email: 'user@example.com', password: 'short' }, { email: 'user@example.com', password: 'あ'.repeat(25) }, { ...credentials(), userId: randomUUID() }]) {
      expect((await app.inject({ method: 'POST', url: '/auth/register', payload })).statusCode).toBe(400);
    }
    const { accessToken } = await register();
    const headers = bearer(accessToken);
    for (const payload of [{ title: '' }, { title: '  ' }, { title: 'x'.repeat(201) }, { title: 'valid', userId: randomUUID() }, { title: 'valid', status: 'done' }]) {
      expect((await app.inject({ method: 'POST', url: '/tasks', headers, payload })).statusCode).toBe(400);
    }
    for (const query of ['page=0', 'page=-1', 'page=1.5', 'page=1e2', 'limit=101', 'limit=0', 'search=x', 'page=1&page=2', 'page=9007199254740991&limit=100']) {
      expect((await app.inject({ url: `/tasks?${query}`, headers })).statusCode).toBe(400);
    }
    expect((await app.inject({ url: '/tasks/invalid', headers })).statusCode).toBe(400);
    for (const payload of [{}, { status: 'invalid' }, { title: ' ' }, { userId: randomUUID() }]) {
      expect((await app.inject({ method: 'PATCH', url: `/tasks/${randomUUID()}`, headers, payload })).statusCode).toBe(400);
    }
    for (let index = 0; index < 3; index++) {
      await app.inject({ method: 'POST', url: '/tasks', headers, payload: { title: `Task ${index}` } });
    }
    expect((await app.inject({ url: '/tasks', headers })).json()).toMatchObject({ page: 1, limit: 20, total: 3 });
    expect((await app.inject({ url: '/tasks?page=2&limit=2', headers })).json()).toMatchObject({ page: 2, limit: 2, total: 3, items: [expect.any(Object)] });
    expect((await app.inject({ url: '/tasks?page=3&limit=2', headers })).json()).toMatchObject({ total: 3, items: [] });
  });

  it('reports repository outages as 500 without leaking error details', async () => {
    const { accessToken } = await register();
    vi.spyOn(users, 'findById').mockRejectedValue(new Error('private-database-detail'));
    const response = await app.inject({ url: '/tasks', headers: bearer(accessToken) });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } });
    expect(response.body).not.toContain('private-database-detail');
  });

  it('returns the same 404 for missing and other-user tasks without changing data', async () => {
    const owner = await register();
    const other = await register('other@example.com');
    const headers = bearer(owner.accessToken);
    const created = await app.inject({ method: 'POST', url: '/tasks', headers, payload: { title: 'Private' } });
    expect(created.statusCode).toBe(201);
    const original = created.json<{ id: string }>();
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      const missing = await app.inject({ method, url: `/tasks/${randomUUID()}`, headers, ...(method === 'PATCH' ? { payload: { status: 'done' } } : {}) });
      const forbidden = await app.inject({ method, url: `/tasks/${original.id}`, headers: bearer(other.accessToken), ...(method === 'PATCH' ? { payload: { status: 'done' } } : {}) });
      expect(missing.statusCode).toBe(404);
      expect(missing.json()).toEqual({ error: { code: 'NOT_FOUND' } });
      expect(forbidden.statusCode).toBe(404);
      expect(forbidden.json()).toEqual(missing.json());
    }
    expect((await app.inject({ url: `/tasks/${original.id}`, headers })).json()).toEqual(original);
    expect((await app.inject({ url: '/tasks', headers: bearer(other.accessToken) })).json()).toEqual({ items: [], page: 1, limit: 20, total: 0 });
  });

  it.each([
    ['invalid status', { status: 'pending' }],
    ['null status', { status: null }],
    ['numeric status', { status: 1 }],
    ['empty title', { title: '' }],
    ['whitespace title', { title: '   ' }],
    ['201-character title', { title: 'x'.repeat(201) }],
    ['unsupported short description', { title: 'Changed', description: 'Description' }],
    ['unsupported long description', { title: 'Changed', description: 'x'.repeat(10_000) }],
  ])('rejects %s on create and update without modifying tasks', async (_label, payload) => {
    const { accessToken } = await register();
    const headers = bearer(accessToken);
    const created = await app.inject({ method: 'POST', url: '/tasks', headers, payload: { title: 'Original' } });
    expect(created.statusCode).toBe(201);
    const original = created.json<{ id: string }>();
    for (const [method, url, body] of [
      ['POST', '/tasks', { title: 'Valid', ...payload }],
      ['PATCH', `/tasks/${original.id}`, payload],
    ] as const) {
      const result = await app.inject({ method, url, headers, payload: body });
      expect(result.statusCode).toBe(400);
      expect(result.json()).toEqual({ error: { code: 'INVALID_INPUT' } });
    }
    expect((await app.inject({ url: `/tasks/${original.id}`, headers })).json()).toEqual(original);
    expect((await app.inject({ url: '/tasks', headers })).json()).toMatchObject({ total: 1, items: [original] });
  });

  it('accepts a 200-character title on creation and update', async () => {
    const { accessToken } = await register();
    const headers = bearer(accessToken);
    const title = 'x'.repeat(200);
    const created = await app.inject({ method: 'POST', url: '/tasks', headers, payload: { title } });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ title });
    const updated = await app.inject({ method: 'PATCH', url: `/tasks/${created.json<{ id: string }>().id}`, headers, payload: { title: 'y'.repeat(200) } });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({ title: 'y'.repeat(200) });
  });

  it('limits login attempts per IP before checking credentials and ignores forged forwarding headers', async () => {
    const find = vi.spyOn(users, 'findByEmail');
    for (let index = 0; index < 5; index++) {
      const response = await app.inject({ method: 'POST', url: '/auth/login', payload: credentials(`missing${index}@example.com`) });
      expect(response.statusCode).toBe(401);
    }
    expect(find).toHaveBeenCalledTimes(5);
    const blocked = await app.inject({ method: 'POST', url: '/auth/login', headers: { 'x-forwarded-for': '192.0.2.1' }, payload: credentials() });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toEqual({ error: { code: 'RATE_LIMIT_EXCEEDED' } });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(find).toHaveBeenCalledTimes(5);
    const otherIp = await app.inject({ method: 'POST', url: '/auth/login', remoteAddress: '192.0.2.2', payload: credentials() });
    expect(otherIp.statusCode).toBe(401);
    const restoredTime = Date.now() + 60_001;
    vi.spyOn(Date, 'now').mockReturnValue(restoredTime);
    expect((await app.inject({ method: 'POST', url: '/auth/login', payload: credentials() })).statusCode).toBe(401);
  });

  it('counts successful and invalid logins without limiting registration or task routes', async () => {
    const owner = await register();
    for (let index = 0; index < 5; index++) {
      expect((await app.inject({ method: 'POST', url: '/auth/login', payload: credentials() })).statusCode).toBe(200);
    }
    expect((await app.inject({ method: 'POST', url: '/auth/login', payload: credentials() })).statusCode).toBe(429);
    await register('second@example.com');
    for (let index = 0; index < 6; index++) {
      expect((await app.inject({ url: '/tasks', headers: bearer(owner.accessToken) })).statusCode).toBe(200);
    }
    for (let index = 0; index < 5; index++) {
      expect((await app.inject({ method: 'POST', url: '/auth/login', remoteAddress: '192.0.2.3', payload: {} })).statusCode).toBe(400);
    }
    expect((await app.inject({ method: 'POST', url: '/auth/login', remoteAddress: '192.0.2.3', payload: credentials() })).statusCode).toBe(429);
  });
});
