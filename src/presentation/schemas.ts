import { z } from 'zod';

const title = z.string().trim().min(1).max(200);
export const credentialsSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(8).refine(value => Buffer.byteLength(value, 'utf8') <= 72),
});
export const createTaskSchema = z.strictObject({ title });
export const updateTaskSchema = z.strictObject({ title: title.optional(), status: z.enum(['todo', 'done']).optional() })
  .refine(value => Object.keys(value).length > 0);
export const taskParamsSchema = z.strictObject({ id: z.uuid() });
const positiveInteger = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().safe().positive());
export const paginationSchema = z.strictObject({
  page: positiveInteger.default(1),
  limit: positiveInteger.pipe(z.number().max(100)).default(20),
}).refine(value => (value.page - 1) * value.limit <= 2_147_483_647);
export const emptySchema = z.strictObject({});
