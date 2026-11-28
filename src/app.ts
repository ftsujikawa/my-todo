import Fastify from 'fastify';
import type { FastifyRequest } from 'fastify';
import type { Writable } from 'node:stream';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import { ZodError, z } from 'zod';
import { ApplicationError } from './domain/errors.js';
import type { UserRepository, TaskRepository } from './domain/repositories.js';
import type { PasswordHasher } from './application/security.js';
import { RegisterUser, LoginUser, GetCurrentUser } from './application/auth.js';
import { CreateTask, ListTasks, GetTask, UpdateTask, DeleteTask } from './application/tasks.js';
import { registerRoutes } from './presentation/routes.js';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; exp?: number };
    user: { sub: string };
  }
}

export interface AppDependencies {
  users: UserRepository;
  tasks: TaskRepository;
  passwords: PasswordHasher;
  jwtSecret: string;
  logger?: boolean;
  logStream?: Writable;
}

export async function buildApp(dependencies: AppDependencies) {
  z.string().min(32).parse(dependencies.jwtSecret);
  const app = Fastify({ logger: dependencies.logger ? {
    redact: ['req.headers.authorization', 'req.body.password', 'res.body.accessToken'],
    serializers: {
      req: (request: FastifyRequest) => ({
        method: request.method,
        url: request.routeOptions.url ?? '[unmatched]',
      }),
    },
    ...(dependencies.logStream ? { stream: dependencies.logStream } : {}),
  } : false });
  await app.register(jwt, {
    secret: dependencies.jwtSecret,
    sign: { algorithm: 'HS256', expiresIn: 3600 },
    verify: { algorithms: ['HS256'] },
  });
  await app.register(rateLimit, { global: false });
  const tokens = { issue: (userId: string) => app.jwt.sign({ sub: userId }) };
  const useCases = {
    register: new RegisterUser(dependencies.users, dependencies.passwords, tokens),
    login: new LoginUser(dependencies.users, dependencies.passwords, tokens),
    current: new GetCurrentUser(dependencies.users),
    createTask: new CreateTask(dependencies.tasks),
    listTasks: new ListTasks(dependencies.tasks),
    getTask: new GetTask(dependencies.tasks),
    updateTask: new UpdateTask(dependencies.tasks),
    deleteTask: new DeleteTask(dependencies.tasks),
  };
  app.setErrorHandler((error, request, reply) => {
    if (typeof error === 'object' && error !== null && 'statusCode' in error && error.statusCode === 429) {
      return reply.code(429).send({ error: { code: 'RATE_LIMIT_EXCEEDED' } });
    }
    if (error instanceof ZodError) return reply.code(400).send({ error: { code: 'INVALID_INPUT' } });
    if (error instanceof ApplicationError) {
      const statuses = { INVALID_INPUT: 400, UNAUTHORIZED: 401, NOT_FOUND: 404, EMAIL_CONFLICT: 409 };
      return reply.code(statuses[error.code]).send({ error: { code: error.code } });
    }
    if (typeof error === 'object' && error !== null && 'statusCode' in error && typeof error.statusCode === 'number' && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: { code: 'INVALID_INPUT' } });
    }
    request.log.error({ message: 'Unhandled request failure' });
    return reply.code(500).send({ error: { code: 'INTERNAL_ERROR' } });
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: { code: 'NOT_FOUND' } }));
  registerRoutes(app, useCases);
  return app;
}
