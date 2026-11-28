import { randomUUID } from 'node:crypto';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { describe, expect, it, vi } from 'vitest';
import { PrismaTaskRepository, PrismaUserRepository } from '../../src/infrastructure/repositories.js';

describe('Prisma repositories', () => {
  it('maps unique constraint races to email conflict and preserves other failures', async () => {
    const duplicate = new PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: '7.10.1' });
    const create = vi.fn().mockRejectedValue(duplicate);
    const database = { user: { create } } as unknown as PrismaClient;
    const users = new PrismaUserRepository(database);
    await expect(users.create({ email: 'user@example.com', passwordHash: 'hash' })).rejects.toMatchObject({ code: 'EMAIL_CONFLICT' });
    const unavailable = new Error('unavailable');
    create.mockRejectedValue(unavailable);
    await expect(users.create({ email: 'user@example.com', passwordHash: 'hash' })).rejects.toBe(unavailable);
  });

  it('applies owner conditions to reads, updates and deletes atomically', async () => {
    const userId = randomUUID();
    const id = randomUUID();
    const task = {
      findFirst: vi.fn().mockResolvedValue(null),
      updateManyAndReturn: vi.fn().mockResolvedValue([]),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    };
    const tasks = new PrismaTaskRepository({ task } as unknown as PrismaClient);
    expect(await tasks.findOwned(userId, id)).toBeNull();
    expect(await tasks.updateOwned(userId, id, { status: 'done' })).toBeNull();
    expect(await tasks.deleteOwned(userId, id)).toBe(false);
    expect(task.findFirst).toHaveBeenCalledWith({ where: { id, userId } });
    expect(task.updateManyAndReturn).toHaveBeenCalledWith({ where: { id, userId }, data: { status: 'done' } });
    expect(task.deleteMany).toHaveBeenCalledWith({ where: { id, userId } });
  });

  it('counts and pages the same owner using a repeatable-read snapshot', async () => {
    const userId = randomUUID();
    const task = { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(5) };
    const transaction = vi.fn(async (queries: Promise<unknown>[]) => Promise.all(queries));
    const tasks = new PrismaTaskRepository({ task, $transaction: transaction } as unknown as PrismaClient);
    expect(await tasks.list(userId, { page: 3, limit: 2 })).toEqual({ items: [], total: 5 });
    expect(task.findMany).toHaveBeenCalledWith({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: 4, take: 2 });
    expect(task.count).toHaveBeenCalledWith({ where: { userId } });
    expect(transaction).toHaveBeenCalledWith(expect.any(Array), { isolationLevel: 'RepeatableRead' });
  });
});
