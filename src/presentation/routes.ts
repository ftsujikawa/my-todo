import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ApplicationError } from '../domain/errors.js';
import { AuthController, TaskController } from './controllers.js';
import type { UseCases } from './controllers.js';
import { emptySchema } from './schemas.js';

export function registerRoutes(app: FastifyInstance, useCases: UseCases) {
  const auth = new AuthController(useCases);
  const tasks = new TaskController(useCases);
  const authenticate = async (request: FastifyRequest) => {
    try {
      await request.jwtVerify();
      z.uuid().parse(request.user.sub);
    } catch {
      throw new ApplicationError('UNAUTHORIZED');
    }
    await useCases.current.execute(request.user.sub);
  };
  app.addHook('preValidation', async request => {
    if (!['GET', 'HEAD', 'DELETE'].includes(request.method) && request.body === undefined) {
      throw new ApplicationError('INVALID_INPUT');
    }
    if (request.method !== 'GET' || request.routeOptions.url !== '/tasks') emptySchema.parse(request.query);
    if (['GET', 'DELETE'].includes(request.method) && request.body !== undefined) emptySchema.parse(request.body);
  });
  app.post('/auth/register', auth.register);
  app.post('/auth/login', { config: { rateLimit: { max: 5, timeWindow: 60_000 } } }, auth.login);
  app.get('/auth/me', { onRequest: authenticate }, auth.current);
  app.post('/tasks', { onRequest: authenticate }, tasks.create);
  app.get('/tasks', { onRequest: authenticate }, tasks.list);
  app.get('/tasks/:id', { onRequest: authenticate }, tasks.get);
  app.patch('/tasks/:id', { onRequest: authenticate }, tasks.update);
  app.delete('/tasks/:id', { onRequest: authenticate }, tasks.delete);
}
