import { publicTask } from '../domain/entities.js';
import type { Pagination, Task, TaskUpdate } from '../domain/entities.js';
import { ApplicationError } from '../domain/errors.js';
import type { TaskRepository } from '../domain/repositories.js';

function requireTask(task: Task | null) {
  if (!task) throw new ApplicationError('NOT_FOUND');
  return publicTask(task);
}

export class CreateTask {
  constructor(private tasks: TaskRepository) {}
  async execute(userId: string, title: string) {
    return publicTask(await this.tasks.create(userId, title));
  }
}

export class ListTasks {
  constructor(private tasks: TaskRepository) {}
  async execute(userId: string, pagination: Pagination) {
    const result = await this.tasks.list(userId, pagination);
    return { ...pagination, total: result.total, items: result.items.map(publicTask) };
  }
}

export class GetTask {
  constructor(private tasks: TaskRepository) {}
  async execute(userId: string, id: string) {
    return requireTask(await this.tasks.findOwned(userId, id));
  }
}

export class UpdateTask {
  constructor(private tasks: TaskRepository) {}
  async execute(userId: string, id: string, input: TaskUpdate) {
    return requireTask(await this.tasks.updateOwned(userId, id, input));
  }
}

export class DeleteTask {
  constructor(private tasks: TaskRepository) {}
  async execute(userId: string, id: string) {
    if (!await this.tasks.deleteOwned(userId, id)) throw new ApplicationError('NOT_FOUND');
  }
}
