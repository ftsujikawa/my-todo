import type { Pagination, Task, TaskUpdate, User } from './entities.js';

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(input: Pick<User, 'email' | 'passwordHash'>): Promise<User>;
}

export interface TaskRepository {
  create(userId: string, title: string): Promise<Task>;
  list(userId: string, pagination: Pagination): Promise<{ items: Task[]; total: number }>;
  findOwned(userId: string, id: string): Promise<Task | null>;
  updateOwned(userId: string, id: string, input: TaskUpdate): Promise<Task | null>;
  deleteOwned(userId: string, id: string): Promise<boolean>;
}
