import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { Pagination, Task, TaskUpdate, User } from '../domain/entities.js';
import type { TaskRepository, UserRepository } from '../domain/repositories.js';
import { ApplicationError } from '../domain/errors.js';

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly database: PrismaClient) {}

  findById(id: string): Promise<User | null> {
    return this.database.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.database.user.findUnique({ where: { email } });
  }

  async create(input: Pick<User, 'email' | 'passwordHash'>): Promise<User> {
    try {
      return await this.database.user.create({ data: input });
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApplicationError('EMAIL_CONFLICT');
      }
      throw error;
    }
  }
}

export class PrismaTaskRepository implements TaskRepository {
  constructor(private readonly database: PrismaClient) {}

  create(userId: string, title: string): Promise<Task> {
    return this.database.task.create({ data: { userId, title } });
  }

  async list(userId: string, { page, limit }: Pagination): Promise<{ items: Task[]; total: number }> {
    const [items, total] = await this.database.$transaction([
      this.database.task.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.database.task.count({ where: { userId } }),
    ], { isolationLevel: 'RepeatableRead' });
    return { items, total };
  }

  findOwned(userId: string, id: string): Promise<Task | null> {
    return this.database.task.findFirst({ where: { id, userId } });
  }

  async updateOwned(userId: string, id: string, input: TaskUpdate): Promise<Task | null> {
    const updated = await this.database.task.updateManyAndReturn({ where: { id, userId }, data: input });
    return updated[0] ?? null;
  }

  async deleteOwned(userId: string, id: string): Promise<boolean> {
    const result = await this.database.task.deleteMany({ where: { id, userId } });
    return result.count > 0;
  }
}
