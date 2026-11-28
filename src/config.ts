import { z } from 'zod';

const postgresUrl = z.url().pipe(z.string().refine(value => ['postgres:', 'postgresql:'].includes(new URL(value).protocol)));

const environmentSchema = z.object({
  DATABASE_URL: postgresUrl,
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().min(1).default('127.0.0.1'),
});

export function readEnvironment(environment: NodeJS.ProcessEnv) {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) throw new Error('Invalid configuration: ' + result.error.issues.map(issue => issue.path.join('.')).join(', '));
  return result.data;
}
