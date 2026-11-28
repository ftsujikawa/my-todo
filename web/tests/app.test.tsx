import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import App from '../src/App'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.replaceState(null, '', '/') })

const task = { id: '11111111-1111-4111-8111-111111111111', title: '仕様を確認', status: 'todo', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
function setup() {
  let owner = 'a'
  let tasks = [task]
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const path = String(input)
    if (path.endsWith('/auth/login')) {
      owner = JSON.parse(String(init?.body)).email.startsWith('b') ? 'b' : 'a'
      return new Response(JSON.stringify({ accessToken: `session-${owner}`, tokenType: 'Bearer', expiresIn: 3600, user: { id: owner === 'a' ? 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' : 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', email: `${owner}@example.com`, createdAt: task.createdAt, updatedAt: task.updatedAt } }))
    }
    expect(new Headers(init?.headers).get('Authorization')).toBe(`Bearer session-${owner}`)
    if (init?.method === 'POST') { tasks = [{ ...task, title: JSON.parse(String(init.body)).title }]; return Response.json(tasks[0], { status: 201 }) }
    if (init?.method === 'PATCH') { tasks = tasks.map(t => ({ ...t, ...JSON.parse(String(init.body)) })); return Response.json(tasks[0]) }
    if (init?.method === 'DELETE') { tasks = []; return new Response(null, { status: 204 }) }
    return Response.json({ items: owner === 'a' ? tasks : [], page: 1, limit: 20, total: owner === 'a' ? tasks.length : 0 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
async function login(email = 'a@example.com') {
  fireEvent.change(screen.getByLabelText('メールアドレス'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('パスワード'), { target: { value: 'test-only-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'ログイン' }))
  await screen.findByRole('heading', { name: 'Task一覧' })
}

describe('Task管理画面', () => {
  it('未認証の/tasksをログインに移動する', async () => {
    const fetchMock = setup(); window.history.replaceState(null, '', '/tasks'); render(<App />)
    await screen.findByRole('heading', { name: 'ログイン' })
    expect(window.location.pathname).toBe('/login'); expect(fetchMock).not.toHaveBeenCalled()
  })
  it('登録・編集・完了切り替え・削除できる', async () => {
    setup(); render(<App />); await login(); await screen.findByText('仕様を確認')
    fireEvent.change(screen.getByLabelText('Taskのタイトル'), { target: { value: '設計を書く' } })
    fireEvent.click(screen.getByRole('button', { name: 'Taskを追加' })); await screen.findByText('設計を書く')
    fireEvent.click(screen.getByRole('button', { name: '編集: 設計を書く' }))
    fireEvent.change(screen.getByLabelText('Taskのタイトル'), { target: { value: '設計をレビュー' } })
    fireEvent.click(screen.getByRole('button', { name: '変更を保存' })); await screen.findByText('設計をレビュー')
    fireEvent.click(screen.getByRole('checkbox')); await screen.findByText('完了')
    fireEvent.click(screen.getByRole('button', { name: '削除: 設計をレビュー' }))
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('button', { name: '削除する' })); await screen.findByText('Taskはまだありません')
  })
  it('別ユーザーのログイン後に前のユーザーのTaskを表示しない', async () => {
    setup(); render(<App />); await login(); await screen.findByText('仕様を確認')
    fireEvent.click(screen.getByRole('button', { name: 'ログアウト' })); await login('b@example.com')
    await screen.findByText('Taskはまだありません'); expect(screen.queryByText('仕様を確認')).not.toBeInTheDocument()
    expect(window.localStorage.length).toBe(0); expect(window.sessionStorage.length).toBe(0)
  })
  it('APIの401で認証を解除する', async () => {
    const mock = setup(); render(<App />); await login(); await screen.findByText('仕様を確認')
    mock.mockResolvedValueOnce(new Response(null, { status: 401 }))
    fireEvent.click(screen.getByRole('button', { name: '再読み込み' }))
    await screen.findByRole('heading', { name: 'ログイン' }); expect(screen.queryByText('仕様を確認')).not.toBeInTheDocument()
  })
  it('ログイン失敗を表示して再試行できる', async () => {
    const mock = setup(); mock.mockResolvedValueOnce(new Response(null, { status: 401 })); render(<App />)
    fireEvent.change(screen.getByLabelText('メールアドレス'), { target: { value: 'a@example.com' } })
    fireEvent.change(screen.getByLabelText('パスワード'), { target: { value: 'test-only-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'ログイン' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('認証に失敗')
    await login(); await screen.findByText('仕様を確認')
  })
  it('空白のTaskをAPIへ送信しない', async () => {
    const mock = setup(); render(<App />); await login(); await screen.findByText('仕様を確認')
    fireEvent.change(screen.getByLabelText('Taskのタイトル'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Taskを追加' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('タイトルを入力'))
    expect(mock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
  })
})
