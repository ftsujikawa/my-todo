import { z } from 'zod'

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(8, 'パスワードは8文字以上にしてください。').refine(value => new TextEncoder().encode(value).length <= 72, 'パスワードは72バイト以内にしてください。'),
})
export const titleSchema = z.string().trim().min(1, 'タイトルを入力してください。').max(200, 'タイトルは200文字以内にしてください。')
export type Credentials = z.infer<typeof credentialsSchema>
export interface Task { id: string; title: string; status: 'todo' | 'done'; createdAt: string; updatedAt: string }
export interface TaskPage { items: Task[]; page: number; limit: number; total: number }
export interface Session { accessToken: string; user: { id: string; email: string } }
export class ApiError extends Error {
  readonly status: number
  constructor(status: number) {
    super(({ 400: '入力内容を確認してください。', 401: '認証に失敗しました。再ログインしてください。', 404: 'Taskが見つかりません。一覧を再読み込みしてください。', 409: 'このメールアドレスは登録済みです。', 429: '試行回数が多すぎます。しばらく待ってからお試しください。' } as Record<number, string>)[status] ?? 'APIエラーが発生しました。時間をおいて再試行してください。')
    this.status = status
  }
}

export function createApi(token?: string, onUnauthorized?: () => void) {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '')
  async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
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
    return response.status === 204 ? undefined as T : response.json() as Promise<T>
  }
  return {
    register: (input: Credentials) => request<Session>('/auth/register', 'POST', credentialsSchema.parse(input)),
    login: (input: Credentials) => request<Session>('/auth/login', 'POST', credentialsSchema.parse(input)),
    getTasks: (page: number) => request<TaskPage>(`/tasks?page=${page}&limit=20`),
    getTask: (id: string) => request<Task>(`/tasks/${encodeURIComponent(id)}`),
    createTask: (title: string) => request<Task>('/tasks', 'POST', { title: titleSchema.parse(title) }),
    updateTask: (id: string, input: { title?: string; status?: Task['status'] }) => request<Task>(`/tasks/${encodeURIComponent(id)}`, 'PATCH', z.object({ title: titleSchema.optional(), status: z.enum(['todo', 'done']).optional() }).refine(value => Object.keys(value).length > 0).parse(input)),
    deleteTask: (id: string) => request<void>(`/tasks/${encodeURIComponent(id)}`, 'DELETE'),
  }
}
export type Api = ReturnType<typeof createApi>
