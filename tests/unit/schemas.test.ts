import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { credentialsSchema, createTaskSchema, paginationSchema, taskParamsSchema, updateTaskSchema } from '../../src/presentation/schemas.js';

describe('Zod API input contracts', () => {
  it('normalizes email but preserves password whitespace and enforces byte boundaries', () => {
    const password = ' '.repeat(2) + 'x'.repeat(68) + ' '.repeat(2);
    expect(credentialsSchema.parse({ email: ' USER@example.com ', password })).toEqual({ email: 'user@example.com', password });
    expect(credentialsSchema.safeParse({ email: 'user@example.com', password: 'x'.repeat(8) }).success).toBe(true);
    expect(credentialsSchema.safeParse({ email: 'user@example.com', password: 'あ'.repeat(24) }).success).toBe(true);
    for (const value of ['x'.repeat(7), 'x'.repeat(73), 'あ'.repeat(25)]) {
      expect(credentialsSchema.safeParse({ email: 'user@example.com', password: value }).success).toBe(false);
    }
    expect(credentialsSchema.safeParse({ email: 'x'.repeat(243) + '@example.com', password }).success).toBe(false);
  });

  it('accepts title boundaries and both statuses while refusing empty or unknown updates', () => {
    expect(createTaskSchema.parse({ title: '  x  ' })).toEqual({ title: 'x' });
    expect(createTaskSchema.safeParse({ title: 'x'.repeat(200) }).success).toBe(true);
    for (const title of ['', '   ', 'x'.repeat(201)]) expect(createTaskSchema.safeParse({ title }).success).toBe(false);
    for (const status of ['todo', 'done']) expect(updateTaskSchema.safeParse({ status }).success).toBe(true);
    for (const value of [{}, { status: 'pending' }, { userId: randomUUID() }, { title: 'x', userId: randomUUID() }]) {
      expect(updateTaskSchema.safeParse(value).success).toBe(false);
    }
    expect(taskParamsSchema.safeParse({ id: randomUUID() }).success).toBe(true);
    expect(taskParamsSchema.safeParse({ id: 'invalid' }).success).toBe(false);
  });

  it('validates decimal pagination and bounds database offsets', () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(paginationSchema.parse({ page: '2', limit: '100' })).toEqual({ page: 2, limit: 100 });
    for (const value of [{ page: '' }, { page: '1.5' }, { page: '1e2' }, { page: '-1' }, { page: '0' }, { limit: '101' }, { page: '2147483649', limit: '1' }, { unknown: 'x' }]) {
      expect(paginationSchema.safeParse(value).success).toBe(false);
    }
  });
});
