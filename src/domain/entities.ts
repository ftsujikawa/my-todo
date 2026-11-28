export interface User {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicUser = Omit<User, 'passwordHash'>;
export type TaskStatus = 'todo' | 'done';

export interface Task {
  id: string;
  userId: string;
  title: string;
  status: TaskStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicTask = Omit<Task, 'userId'>;
export type TaskUpdate = Partial<Pick<Task, 'title' | 'status'>>;
export interface Pagination { page: number; limit: number }
export interface TaskPage extends Pagination { items: PublicTask[]; total: number }

export function publicUser(user: User): PublicUser {
  return { id: user.id, email: user.email, createdAt: user.createdAt, updatedAt: user.updatedAt };
}

export function publicTask(task: Task): PublicTask {
  return { id: task.id, title: task.title, status: task.status, createdAt: task.createdAt, updatedAt: task.updatedAt };
}
