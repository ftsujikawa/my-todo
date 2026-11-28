import { z } from 'zod'

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(8, 'パスワードは8文字以上にしてください。').refine(value => new TextEncoder().encode(value).length <= 72, 'パスワードは72バイト以内にしてください。'),
})
export const titleSchema = z.string().trim().min(1, 'タイトルを入力してください。').max(200, 'タイトルは200文字以内にしてください。')
export type Credentials = z.infer<typeof credentialsSchema>
const timestamps = { createdAt: z.iso.datetime(), updatedAt: z.iso.datetime() }
export const taskSchema = z.object({
  id: z.uuid(), title: z.string().min(1).max(200), status: z.enum(['todo', 'done']), ...timestamps,
})
export const taskPageSchema = z.object({
  items: z.array(taskSchema), page: z.number().int().safe().positive(),
  limit: z.number().int().min(1).max(100), total: z.number().int().safe().nonnegative(),
})
export const sessionSchema = z.object({
  accessToken: z.string().min(1), tokenType: z.literal('Bearer'), expiresIn: z.number().int().positive(),
  user: z.object({ id: z.uuid(), email: z.email(), ...timestamps }),
})
const updateTaskSchema = z.object({ title: titleSchema.optional(), status: z.enum(['todo', 'done']).optional() })
  .refine(value => value.title !== undefined || value.status !== undefined, '更新内容を入力してください。')
export type Task = z.infer<typeof taskSchema>
export type TaskPage = z.infer<typeof taskPageSchema>
export type Session = z.infer<typeof sessionSchema>
export class ApiError extends Error {
  readonly status: number
  constructor(status: number) {
    super(({ 400: '入力内容を確認してください。', 401: '認証に失敗しました。再ログインしてください。', 404: 'Taskが見つかりません。一覧を再読み込みしてください。', 409: 'このメールアドレスは登録済みです。', 429: '試行回数が多すぎます。しばらく待ってからお試しください。' } as Record<number, string>)[status] ?? 'APIエラーが発生しました。時間をおいて再試行してください。')
    this.status = status
  }
}

export function createApi(token?: string, onUnauthorized?: () => void) {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '')
  async function request<T>(schema: z.ZodType<T>, expectedStatus: number, path: string, method = 'GET', body?: unknown): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
    } catch { throw new Error('APIに接続できません。接続状況を確認して再試行してください。') }
    if (!response.ok) {
      if (response.status === 401 && token) onUnauthorized?.()
      throw new ApiError(response.status)
    }
    try {
      if (response.status !== expectedStatus) throw new Error('Unexpected status')
      return schema.parse(response.status === 204 ? undefined : await response.json())
    } catch { throw new Error('APIからの応答形式が正しくありません。時間をおいて再試行してください。') }
  }
  return {
    register: (input: Credentials) => request(sessionSchema, 201, '/auth/register', 'POST', credentialsSchema.parse(input)),
    login: (input: Credentials) => request(sessionSchema, 200, '/auth/login', 'POST', credentialsSchema.parse(input)),
    getTasks: (page: number) => request(taskPageSchema, 200, `/tasks?page=${page}&limit=20`),
    getTask: (id: string) => request(taskSchema, 200, `/tasks/${encodeURIComponent(id)}`),
    createTask: (title: string) => request(taskSchema, 201, '/tasks', 'POST', { title: titleSchema.parse(title) }),
    updateTask: (id: string, input: { title?: string; status?: Task['status'] }) => request(taskSchema, 200, `/tasks/${encodeURIComponent(id)}`, 'PATCH', updateTaskSchema.parse(input)),
    deleteTask: (id: string) => request(z.void(), 204, `/tasks/${encodeURIComponent(id)}`, 'DELETE'),
  }
}
export type Api = ReturnType<typeof createApi>
