import { randomBytes } from 'node:crypto'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import { buildApp } from '../../src/app'
import { BcryptPasswordHasher } from '../../src/infrastructure/passwords'
import { MemoryTasks, MemoryUsers } from '../../tests/helpers/memory'
import { createApi, type Session } from '../src/api/client'
import App from '../src/App'

// Exercise the actual HTTP handlers, JWT validation and use cases without a
// listening socket or a database. Only fetch transport is replaced by inject.
let app: Awaited<ReturnType<typeof buildApp>>
let users: MemoryUsers
let tasks: MemoryTasks
let requests: { method: string; path: string; status: number }[]
const password = randomBytes(12).toString('hex')
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
beforeEach(async () => {
  users = new MemoryUsers()
  tasks = new MemoryTasks()
  requests = []
  app = await buildApp({ users, tasks, passwords: new BcryptPasswordHasher(), jwtSecret: randomBytes(32).toString('hex') })
  await app.ready()
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input), window.location.origin)
    const headers = Object.fromEntries(new Headers(init?.headers))
    const method = init?.method ?? 'GET'
    const path = url.pathname.replace(/^\/api/, '') + url.search
    const response = await app.inject({ method: method as 'GET' | 'POST' | 'PATCH' | 'DELETE', url: path, headers, ...(init?.body ? { payload: String(init.body) } : {}) })
    requests.push({ method, path, status: response.statusCode })
    return new Response(response.statusCode === 204 ? null : response.body, { status: response.statusCode })
  })
  window.history.replaceState(null, '', '/tasks')
})
afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await app.close()
  window.history.replaceState(null, '', '/')
})
async function seed(email = 'a@example.com') {
  const result = await app.inject({ method: 'POST', url: '/auth/register', payload: { email, password } })
  expect(result.statusCode).toBe(201)
  return result.json<Session>()
}
async function login(user: ReturnType<typeof userEvent.setup>, email = 'a@example.com', value = password) {
  await user.clear(screen.getByLabelText('メールアドレス'))
  await user.type(screen.getByLabelText('メールアドレス'), email)
  await user.clear(screen.getByLabelText('パスワード'))
  await user.type(screen.getByLabelText('パスワード'), value)
  await user.click(screen.getByRole('button', { name: 'ログイン' }))
}
async function add(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.type(screen.getByLabelText('Taskのタイトル'), title)
  await user.click(screen.getByRole('button', { name: 'Taskを追加' }))
  await screen.findByText(title)
  await waitFor(() => expect(screen.getByLabelText('Taskのタイトル')).toHaveValue(''))
}

describe('画面と実APIのユーザーフロー（メモリRepository）', () => {
  it('未認証アクセスから登録・Task作成・編集・状態更新・削除まで完了する', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('heading', { name: 'ログイン' })
    expect(window.location.pathname).toBe('/login')
    await user.click(screen.getByRole('button', { name: 'はじめての方はアカウントを作成' }))
    await user.type(screen.getByLabelText('メールアドレス'), 'new@example.com')
    await user.type(screen.getByLabelText('パスワード'), password)
    await user.click(screen.getByRole('button', { name: '登録してはじめる' }))
    await screen.findByText('Taskはまだありません')
    expect(window.location.pathname).toBe('/tasks')
    await add(user, 'レビュー準備')
    await user.click(screen.getByRole('button', { name: '編集: レビュー準備' }))
    await user.clear(screen.getByLabelText('Taskのタイトル'))
    await user.type(screen.getByLabelText('Taskのタイトル'), 'レビュー実施')
    await user.click(screen.getByRole('button', { name: '変更を保存' }))
    await screen.findByText('レビュー実施')
    await user.click(screen.getByRole('checkbox', { name: 'レビュー実施を完了にする' }))
    await screen.findByText('完了')
    await user.click(screen.getByRole('checkbox', { name: 'レビュー実施を未完了にする' }))
    await screen.findByText('未完了')
    await user.click(screen.getByRole('button', { name: '削除: レビュー実施' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'キャンセル' }))
    expect(requests.filter(r => r.method === 'DELETE')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: '削除: レビュー実施' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '削除する' }))
    await screen.findByText('Taskはまだありません')
    expect(requests).toEqual(expect.arrayContaining([
      { method: 'POST', path: '/auth/register', status: 201 },
      { method: 'POST', path: '/tasks', status: 201 },
      expect.objectContaining({ method: 'PATCH', status: 200 }),
      expect.objectContaining({ method: 'DELETE', status: 204 }),
    ]))
  })

  it('ログイン失敗から正しいパスワードで復旧できる', async () => {
    await seed()
    const user = userEvent.setup(); render(<App />)
    await login(user, 'a@example.com', 'incorrect-password')
    expect(await screen.findByRole('alert')).toHaveTextContent('認証に失敗')
    expect(window.location.pathname).toBe('/login')
    await login(user)
    await screen.findByText('Taskはまだありません')
    expect(requests.filter(r => r.path === '/auth/login').map(r => r.status)).toEqual([401, 200])
  })

  it('重複登録の409を表示した後に既存アカウントでログインできる', async () => {
    await seed()
    const user = userEvent.setup(); render(<App />)
    await user.click(screen.getByRole('button', { name: 'はじめての方はアカウントを作成' }))
    await user.type(screen.getByLabelText('メールアドレス'), 'a@example.com')
    await user.type(screen.getByLabelText('パスワード'), password)
    await user.click(screen.getByRole('button', { name: '登録してはじめる' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('登録済み')
    await user.click(screen.getByRole('button', { name: 'アカウントをお持ちの方はログイン' }))
    await login(user); await screen.findByText('Taskはまだありません')
    expect(requests).toContainEqual({ method: 'POST', path: '/auth/register', status: 409 })
  })

  it('ユーザー切り替えでTaskを分離し他ユーザーの直接取得・更新・削除を拒否する', async () => {
    const owner = await seed()
    const other = await seed('b@example.com')
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    await add(user, 'AだけのTask')
    const headers = { authorization: `Bearer ${owner.accessToken}` }
    const list = await app.inject({ url: '/tasks', headers })
    const original = list.json<{ items: { id: string; title: string }[] }>().items[0]!
    await user.click(screen.getByRole('button', { name: 'ログアウト' }))
    await login(user, 'b@example.com'); await screen.findByText('Taskはまだありません')
    expect(screen.queryByText('AだけのTask')).not.toBeInTheDocument()
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      const response = await app.inject({ method, url: `/tasks/${original.id}`, headers: { authorization: `Bearer ${other.accessToken}` }, ...(method === 'PATCH' ? { payload: { title: '不正変更' } } : {}) })
      expect(response.statusCode).toBe(404)
    }
    await add(user, 'BだけのTask')
    await user.click(screen.getByRole('button', { name: 'ログアウト' }))
    await login(user); await screen.findByText('AだけのTask')
    expect(screen.queryByText('BだけのTask')).not.toBeInTheDocument()
    expect((await app.inject({ url: `/tasks/${original.id}`, headers })).json()).toEqual(original)
  })

  it('認証対象ユーザーが無効になった場合は実APIの401でTaskを消去する', async () => {
    const owner = await seed()
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    await add(user, '非公開Task')
    users.records.delete(owner.user.id)
    await user.click(screen.getByRole('button', { name: '再読み込み' }))
    await screen.findByRole('heading', { name: 'ログイン' })
    expect(screen.getByRole('status')).toHaveTextContent('セッションが終了')
    expect(screen.queryByText('非公開Task')).not.toBeInTheDocument()
    expect(requests).toContainEqual({ method: 'GET', path: '/tasks?page=1&limit=20', status: 401 })
  })

  it('21件のページ送りと最終ページの削除後の戻りを実APIで確認する', async () => {
    const owner = await seed()
    for (let index = 0; index < 21; index++) {
      const response = await app.inject({ method: 'POST', url: '/tasks', headers: { authorization: `Bearer ${owner.accessToken}` }, payload: { title: `Task ${index}` } })
      expect(response.statusCode).toBe(201)
    }
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('21件のTask')
    expect(screen.getAllByRole('listitem')).toHaveLength(20)
    expect(screen.getByRole('button', { name: '前のページ' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '次のページ' }))
    await screen.findByText('2 / 2')
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
    expect(screen.getByRole('button', { name: '次のページ' })).toBeDisabled()
    await user.click(within(screen.getByRole('listitem')).getByRole('button', { name: /^削除:/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '削除する' }))
    await screen.findByText('20件のTask')
    expect(screen.queryByRole('navigation', { name: 'Taskのページ' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(20)
    expect(requests).toContainEqual({ method: 'GET', path: '/tasks?page=2&limit=20', status: 200 })
  })

  it('再マウント時は再ログインが必要でJWTを永続ストレージに保存しない', async () => {
    await seed()
    const user = userEvent.setup(); const view = render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    await add(user, '再ログイン後も残るTask')
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
    view.unmount()
    const requestCount = requests.length
    render(<App />)
    await screen.findByRole('heading', { name: 'ログイン' })
    expect(window.location.pathname).toBe('/login')
    expect(screen.queryByText('再ログイン後も残るTask')).not.toBeInTheDocument()
    expect(requests).toHaveLength(requestCount)
    await login(user); await screen.findByText('再ログイン後も残るTask')
  })
})


describe('APIクライアントと実APIの契約', () => {
  it('全7メソッドの入出力とHTTPステータスが一致する', async () => {
    const publicApi = createApi()
    const registered = await publicApi.register({ email: ' CONTRACT@example.com ', password })
    expect(registered).toMatchObject({ tokenType: 'Bearer', expiresIn: 3600, user: { email: 'contract@example.com' } })
    expect(registered.user).not.toHaveProperty('passwordHash')
    const session = await publicApi.login({ email: 'contract@example.com', password })
    const api = createApi(session.accessToken)
    const created = await api.createTask('  契約確認  ')
    expect(created).toMatchObject({ title: '契約確認', status: 'todo' })
    expect(created).not.toHaveProperty('userId')
    expect(await api.getTask(created.id)).toEqual(created)
    expect(await api.getTasks(1)).toEqual({ items: [created], page: 1, limit: 20, total: 1 })
    const updated = await api.updateTask(created.id, { title: '確認済み', status: 'done' })
    expect(updated).toMatchObject({ id: created.id, title: '確認済み', status: 'done' })
    expect(await api.getTask(created.id)).toEqual(updated)
    await expect(api.deleteTask(created.id)).resolves.toBeUndefined()
    expect(await api.getTasks(1)).toEqual({ items: [], page: 1, limit: 20, total: 0 })
    expect(requests).toEqual([
      { method: 'POST', path: '/auth/register', status: 201 },
      { method: 'POST', path: '/auth/login', status: 200 },
      { method: 'POST', path: '/tasks', status: 201 },
      { method: 'GET', path: `/tasks/${created.id}`, status: 200 },
      { method: 'GET', path: '/tasks?page=1&limit=20', status: 200 },
      { method: 'PATCH', path: `/tasks/${created.id}`, status: 200 },
      { method: 'GET', path: `/tasks/${created.id}`, status: 200 },
      { method: 'DELETE', path: `/tasks/${created.id}`, status: 204 },
      { method: 'GET', path: '/tasks?page=1&limit=20', status: 200 },
    ])
  })

  it('401・404・409をApiErrorに変換し他ユーザーのデータを変更しない', async () => {
    const owner = await seed()
    const other = await seed('other@example.com')
    const ownerApi = createApi(owner.accessToken)
    const otherApi = createApi(other.accessToken)
    const task = await ownerApi.createTask('所有者限定')
    for (const action of [() => otherApi.getTask(task.id), () => otherApi.updateTask(task.id, { title: '不正変更' }), () => otherApi.deleteTask(task.id)]) {
      await expect(action()).rejects.toMatchObject({ status: 404 })
    }
    expect(await otherApi.getTasks(1)).toMatchObject({ items: [], total: 0 })
    expect(await ownerApi.getTask(task.id)).toEqual(task)
    await expect(createApi().register({ email: 'a@example.com', password })).rejects.toMatchObject({ status: 409 })
    const onUnauthorized = vi.fn()
    await expect(createApi('invalid-token', onUnauthorized).getTasks(1)).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })
})


describe('異常状態からの画面復旧', () => {
  it('API停止相当の通信失敗で作成を終了し、入力を保持して復旧後に再試行できる', async () => {
    await seed()
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    const transport = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('connection refused')))
    await user.type(screen.getByLabelText('Taskのタイトル'), '復旧後に作成')
    await user.click(screen.getByRole('button', { name: 'Taskを追加' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('APIに接続できません')
    expect(screen.queryByRole('button', { name: '保存中…' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Taskのタイトル')).toHaveValue('復旧後に作成')
    expect(screen.getByRole('button', { name: 'Taskを追加' })).toBeEnabled()
    expect(screen.queryByText('復旧後に作成')).not.toBeInTheDocument()
    vi.stubGlobal('fetch', transport)
    await user.click(screen.getByRole('button', { name: 'Taskを追加' }))
    await screen.findByText('復旧後に作成')
    await waitFor(() => expect(screen.getByLabelText('Taskのタイトル')).toHaveValue(''))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('作成APIの500を表示して入力を保持し、内部情報を表示せず再試行できる', async () => {
    await seed()
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    vi.spyOn(tasks, 'create').mockRejectedValueOnce(new Error('private-database-detail'))
    await user.type(screen.getByLabelText('Taskのタイトル'), '再送するTask')
    await user.click(screen.getByRole('button', { name: 'Taskを追加' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('APIエラーが発生')
    expect(screen.queryByText(/private-database-detail/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Taskのタイトル')).toHaveValue('再送するTask')
    expect(screen.getByRole('button', { name: 'Taskを追加' })).toBeEnabled()
    expect(tasks.records.size).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Taskを追加' }))
    await screen.findByText('再送するTask')
    await waitFor(() => expect(screen.getByLabelText('Taskのタイトル')).toHaveValue(''))
    expect(tasks.records.size).toBe(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('遅延した作成レスポンスを待つ間は二重操作を防ぎ完了後に操作を再開できる', async () => {
    await seed()
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    const transport = globalThis.fetch
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const delayed = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      if (init?.method === 'POST') await gate
      return transport(input, init)
    })
    vi.stubGlobal('fetch', delayed)
    await user.type(screen.getByLabelText('Taskのタイトル'), '遅延Task')
    await user.click(screen.getByRole('button', { name: 'Taskを追加' }))
    const save = await screen.findByRole('button', { name: '保存中…' })
    expect(save).toBeDisabled()
    expect(screen.getByLabelText('Taskのタイトル')).toBeDisabled()
    expect(screen.getByRole('button', { name: '再読み込み' })).toBeDisabled()
    await user.click(save)
    expect(delayed).toHaveBeenCalledTimes(1)
    release()
    await screen.findByText('遅延Task')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Taskを追加' })).toBeEnabled())
    expect(screen.getByLabelText('Taskのタイトル')).toHaveValue('')
    expect(screen.getByRole('button', { name: '再読み込み' })).toBeEnabled()
    expect(tasks.records.size).toBe(1)
  })

  it('更新中の401で認証を解除してTaskと編集中の入力を消去する', async () => {
    const owner = await seed()
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    await add(user, '期限切れ前のTask')
    await user.click(screen.getByRole('button', { name: '編集: 期限切れ前のTask' }))
    await user.clear(screen.getByLabelText('Taskのタイトル'))
    await user.type(screen.getByLabelText('Taskのタイトル'), '未保存の内容')
    users.records.delete(owner.user.id)
    await user.click(screen.getByRole('button', { name: '変更を保存' }))
    await screen.findByRole('heading', { name: 'ログイン' })
    expect(screen.getByRole('status')).toHaveTextContent('セッションが終了')
    expect(screen.queryByText('期限切れ前のTask')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Taskのタイトル')).not.toBeInTheDocument()
    expect(requests).toContainEqual(expect.objectContaining({ method: 'PATCH', status: 401 }))
    expect([...tasks.records.values()][0]?.title).toBe('期限切れ前のTask')
  })

  it('別操作で削除されたTaskの更新404から一覧再読み込みで復旧できる', async () => {
    const owner = await seed()
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    await add(user, '削除予定Task')
    const id = [...tasks.records.keys()][0]!
    await user.click(screen.getByRole('button', { name: '編集: 削除予定Task' }))
    await createApi(owner.accessToken).deleteTask(id)
    await user.clear(screen.getByLabelText('Taskのタイトル'))
    await user.type(screen.getByLabelText('Taskのタイトル'), '存在しないTaskを更新')
    await user.click(screen.getByRole('button', { name: '変更を保存' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Taskが見つかりません')
    expect(screen.getByRole('button', { name: '変更を保存' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'キャンセル' }))
    await user.click(screen.getByRole('button', { name: '再読み込み' }))
    await screen.findByText('Taskはまだありません')
    expect(screen.queryByText('削除予定Task')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await add(user, '復旧確認Task')
  })

  it('空白タイトルのValidationエラーから修正して作成できる', async () => {
    await seed()
    const user = userEvent.setup(); render(<App />)
    await login(user); await screen.findByText('Taskはまだありません')
    const count = requests.length
    await user.type(screen.getByLabelText('Taskのタイトル'), '   ')
    await user.click(screen.getByRole('button', { name: 'Taskを追加' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('タイトルを入力')
    expect(requests).toHaveLength(count)
    expect(screen.getByRole('button', { name: 'Taskを追加' })).toBeEnabled()
    await user.clear(screen.getByLabelText('Taskのタイトル'))
    await add(user, '修正済みTask')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('ログイン回数制限の429を表示して認証中状態を終了する', async () => {
    await seed()
    for (let index = 0; index < 5; index++) {
      await expect(createApi().login({ email: 'missing@example.com', password })).rejects.toMatchObject({ status: 401 })
    }
    const user = userEvent.setup(); render(<App />)
    await login(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('試行回数が多すぎます')
    expect(screen.getByRole('button', { name: 'ログイン' })).toBeEnabled()
    expect(screen.getByLabelText('メールアドレス')).toBeEnabled()
    expect(screen.queryByRole('button', { name: '認証中…' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Task一覧' })).not.toBeInTheDocument()
    expect(requests).toContainEqual({ method: 'POST', path: '/auth/login', status: 429 })
  })

  it('不正なページ番号とUUIDは実APIの400となり正しい一覧取得は継続できる', async () => {
    const owner = await seed()
    const onUnauthorized = vi.fn()
    const api = createApi(owner.accessToken, onUnauthorized)
    await expect(api.getTasks(0)).rejects.toMatchObject({ status: 400 })
    await expect(api.getTask('invalid-id')).rejects.toMatchObject({ status: 400 })
    expect(onUnauthorized).not.toHaveBeenCalled()
    expect(await api.getTasks(1)).toEqual({ items: [], page: 1, limit: 20, total: 0 })
  })
})
