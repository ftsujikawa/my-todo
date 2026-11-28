import type { FastifyReply, FastifyRequest } from 'fastify';
import type { RegisterUser, LoginUser, GetCurrentUser } from '../application/auth.js';
import type { CreateTask, ListTasks, GetTask, UpdateTask, DeleteTask } from '../application/tasks.js';
import { credentialsSchema, createTaskSchema, updateTaskSchema, taskParamsSchema, paginationSchema } from './schemas.js';

export interface UseCases {
  register: RegisterUser;
  login: LoginUser;
  current: GetCurrentUser;
  createTask: CreateTask;
  listTasks: ListTasks;
  getTask: GetTask;
  updateTask: UpdateTask;
  deleteTask: DeleteTask;
}

export class AuthController {
  constructor(private useCases: UseCases) {}
  register = async (request: FastifyRequest, reply: FastifyReply) => {
    const result = await this.useCases.register.execute(credentialsSchema.parse(request.body));
    return reply.code(201).send(result);
  };
  login = async (request: FastifyRequest) => this.useCases.login.execute(credentialsSchema.parse(request.body));
  current = async (request: FastifyRequest) => ({ user: await this.useCases.current.execute(request.user.sub) });
}

export class TaskController {
  constructor(private useCases: UseCases) {}
  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = createTaskSchema.parse(request.body);
    return reply.code(201).send(await this.useCases.createTask.execute(request.user.sub, input.title));
  };
  list = async (request: FastifyRequest) => this.useCases.listTasks.execute(request.user.sub, paginationSchema.parse(request.query));
  get = async (request: FastifyRequest) => this.useCases.getTask.execute(request.user.sub, taskParamsSchema.parse(request.params).id);
  update = async (request: FastifyRequest) => {
    const { id } = taskParamsSchema.parse(request.params);
    const input = updateTaskSchema.parse(request.body);
    return this.useCases.updateTask.execute(request.user.sub, id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    });
  };
  delete = async (request: FastifyRequest, reply: FastifyReply) => {
    await this.useCases.deleteTask.execute(request.user.sub, taskParamsSchema.parse(request.params).id);
    return reply.code(204).send();
  };
}
