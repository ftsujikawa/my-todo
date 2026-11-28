import { randomUUID } from 'node:crypto';
import type { Pagination, Task, TaskUpdate, User } from '../../src/domain/entities.js';
import type { TaskRepository, UserRepository } from '../../src/domain/repositories.js';
import { ApplicationError } from '../../src/domain/errors.js';

export class MemoryUsers implements UserRepository {
  records = new Map<string, User>();
  async findById(id: string) { return this.records.get(id) ?? null; }
  async findByEmail(email: string) { return [...this.records.values()].find(user => user.email === email) ?? null; }
  async create(input: Pick<User, 'email' | 'passwordHash'>) {
    if (await this.findByEmail(input.email)) throw new ApplicationError('EMAIL_CONFLICT');
    const user = { ...input, id: randomUUID(), createdAt: new Date(), updatedAt: new Date() };
    this.records.set(user.id, user);
    return user;
  }
}

export class MemoryTasks implements TaskRepository {
  records = new Map<string, Task>();
  async create(userId: string, title: string) {
    const task: Task = { id: randomUUID(), userId, title, status: 'todo', createdAt: new Date(), updatedAt: new Date() };
    this.records.set(task.id, task);
    return task;
  }
  async list(userId: string, { page, limit }: Pagination) {
    const tasks = [...this.records.values()].filter(task => task.userId === userId)
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime() || right.id.localeCompare(left.id));
    return { items: tasks.slice((page - 1) * limit, page * limit), total: tasks.length };
  }
  async findOwned(userId: string, id: string) {
    const task = this.records.get(id);
    return task?.userId === userId ? task : null;
  }
  async updateOwned(userId: string, id: string, input: TaskUpdate) {
    const task = await this.findOwned(userId, id);
    if (!task) return null;
    const updated = { ...task, ...input, updatedAt: new Date() };
    this.records.set(id, updated);
    return updated;
  }
  async deleteOwned(userId: string, id: string) {
    if (!await this.findOwned(userId, id)) return false;
    return this.records.delete(id);
  }
}
