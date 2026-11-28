import { describe, expect, it, vi } from 'vitest';
import { RegisterUser, LoginUser, GetCurrentUser } from '../../src/application/auth.js';
import { CreateTask, ListTasks, GetTask, UpdateTask, DeleteTask } from '../../src/application/tasks.js';
import { MemoryTasks, MemoryUsers } from '../helpers/memory.js';

describe('authentication use cases', () => {
  const passwords = { hash: vi.fn(async () => 'hashed'), verify: vi.fn(async (password: string) => password === 'correct-password') };
  const tokens = { issue: (userId: string) => `token:${userId}` };

  it('normalizes email, hashes password, omits hash, rejects duplicates', async () => {
    const users = new MemoryUsers();
    const register = new RegisterUser(users, passwords, tokens);
    const result = await register.execute({ email: ' USER@example.com ', password: 'correct-password' });
    expect(result.user.email).toBe('user@example.com');
    expect(result.user).not.toHaveProperty('passwordHash');
    expect((await users.findById(result.user.id))?.passwordHash).toBe('hashed');
    expect(passwords.hash).toHaveBeenCalledWith('correct-password');
    await expect(register.execute({ email: 'user@example.com', password: 'other-password' })).rejects.toMatchObject({ code: 'EMAIL_CONFLICT' });
    const login = new LoginUser(users, passwords, tokens);
    expect((await login.execute({ email: ' USER@example.com ', password: 'correct-password' })).user.id).toBe(result.user.id);
    for (const input of [{ email: 'user@example.com', password: 'wrong-password' }, { email: 'missing@example.com', password: 'correct-password' }]) {
      await expect(login.execute(input)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    }
    expect(await new GetCurrentUser(users).execute(result.user.id)).toEqual(result.user);
    await expect(new GetCurrentUser(users).execute('missing')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('task use cases', () => {
  it('supports CRUD and paginated owner isolation', async () => {
    const tasks = new MemoryTasks();
    const create = new CreateTask(tasks);
    const own = await create.execute('owner', 'First');
    await create.execute('other', 'Private');
    expect(own.status).toBe('todo');
    expect(own).not.toHaveProperty('userId');
    expect(await new ListTasks(tasks).execute('owner', { page: 1, limit: 1 })).toMatchObject({ total: 1, items: [own] });
    expect(await new ListTasks(tasks).execute('owner', { page: 2, limit: 1 })).toMatchObject({ total: 1, items: [] });
    const get = new GetTask(tasks);
    const update = new UpdateTask(tasks);
    const remove = new DeleteTask(tasks);
    await expect(get.execute('other', own.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(update.execute('other', own.id, { status: 'done' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(remove.execute('other', own.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await get.execute('owner', own.id)).toEqual(own);
    expect(await update.execute('owner', own.id, { status: 'done' })).toMatchObject({ title: 'First', status: 'done' });
    await remove.execute('owner', own.id);
    await expect(get.execute('owner', own.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
