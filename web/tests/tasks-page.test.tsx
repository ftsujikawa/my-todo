import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@testing-library/jest-dom/vitest'
import { createApi, type Task, type TaskPage } from '../src/api/client'
import { TasksPage } from '../src/pages/TasksPage'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
const clients: QueryClient[] = []
afterEach(() => {
  cleanup()
  clients.splice(0).forEach(client => client.clear())
  vi.unstubAllGlobals()
})
const task: Task = { id: 'task-a', title: '仕様を確認', status: 'todo', createdAt: '', updatedAt: '' }
const page = (items = [task], total = items.length, current = 1): TaskPage => ({ items, total, page: current, limit: 20 })
function setup(data = page(), getTasks = vi.fn().mockResolvedValue(data)) {
  const api = {
    ...createApi(),
    getTasks,
    createTask: vi.fn().mockResolvedValue(task),
    updateTask: vi.fn().mockResolvedValue(task),
    deleteTask: vi.fn().mockResolvedValue(undefined),
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  clients.push(client)
  const view = render(<QueryClientProvider client={client}><TasksPage key="user-a" api={api} userId="user-a" /></QueryClientProvider>)
  return { api, client, view }
}
async function loaded() { await screen.findByText(task.title) }
function submit(title: string) {
  fireEvent.change(screen.getByLabelText('Taskのタイトル'), { target: { value: title } })
  fireEvent.submit(screen.getByLabelText('Taskのタイトル').closest('form')!)
}
async function edit() {
  await loaded()
  fireEvent.click(screen.getByRole('button', { name: `編集: ${task.title}` }))
}
async function openDelete() {
  await loaded()
  fireEvent.click(screen.getByRole('button', { name: `削除: ${task.title}` }))
  return screen.getByRole('dialog')
}

describe('Task一覧 正常系（10本）', () => {
  it('タイトル・件数・未完了状態を表示する', async () => {
    const { api } = setup(); await loaded()
    expect(screen.getByText('1件のTask')).toBeInTheDocument()
    expect(screen.getByText('未完了')).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(api.getTasks).toHaveBeenCalledWith(1)
  })
  it('完了済みTaskをチェック済みで表示する', async () => {
    setup(page([{ ...task, status: 'done' }])); await loaded()
    expect(screen.getByRole('checkbox')).toBeChecked()
    expect(screen.getByText('完了')).toBeInTheDocument()
  })
  it('作成時に前後の空白を除去し成功通知と入力リセットを行う', async () => {
    const { api } = setup(); await loaded(); submit('  新しいTask  ')
    await screen.findByText('Taskを追加しました。')
    expect(api.createTask).toHaveBeenCalledExactlyOnceWith('新しいTask')
    expect(screen.getByLabelText('Taskのタイトル')).toHaveValue('')
  })
  it('編集時に対象IDと変更後タイトルを送信する', async () => {
    const { api } = setup(); await edit()
    expect(screen.getByLabelText('Taskのタイトル')).toHaveValue(task.title)
    submit('変更後'); await screen.findByText('Taskを更新しました。')
    expect(api.updateTask).toHaveBeenCalledExactlyOnceWith(task.id, { title: '変更後' })
  })
  it('編集をキャンセルすると更新せず新規フォームに戻る', async () => {
    const { api } = setup(); await edit()
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }))
    expect(screen.getByLabelText('Taskのタイトル')).toHaveValue('')
    expect(api.updateTask).not.toHaveBeenCalled()
  })
  it('未完了から完了へ更新する', async () => {
    const { api } = setup(); await loaded(); fireEvent.click(screen.getByRole('checkbox'))
    await screen.findByText('Taskを更新しました。')
    expect(api.updateTask).toHaveBeenCalledExactlyOnceWith(task.id, { status: 'done' })
  })
  it('完了から未完了へ更新する', async () => {
    const { api } = setup(page([{ ...task, status: 'done' }])); await loaded(); fireEvent.click(screen.getByRole('checkbox'))
    await screen.findByText('Taskを更新しました。')
    expect(api.updateTask).toHaveBeenCalledExactlyOnceWith(task.id, { status: 'todo' })
  })
  it('削除をキャンセルするとTaskを保持する', async () => {
    const { api } = setup(); const dialog = await openDelete()
    fireEvent.click(within(dialog).getByRole('button', { name: 'キャンセル' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(api.deleteTask).not.toHaveBeenCalled(); expect(screen.getByText(task.title)).toBeInTheDocument()
  })
  it('削除確認後に対象IDを送信して一覧を再取得する', async () => {
    const { api } = setup(); const dialog = await openDelete()
    api.getTasks.mockResolvedValue(page([]))
    fireEvent.click(within(dialog).getByRole('button', { name: '削除する' }))
    await screen.findByText('Taskはまだありません')
    expect(api.deleteTask).toHaveBeenCalledExactlyOnceWith(task.id)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('再読み込みで更新後の一覧を表示する', async () => {
    const { api } = setup(); await loaded()
    api.getTasks.mockResolvedValue(page([{ ...task, title: '最新のTask' }]))
    fireEvent.click(screen.getByRole('button', { name: '再読み込み' }))
    await screen.findByText('最新のTask'); expect(api.getTasks).toHaveBeenCalledTimes(2)
  })
})

describe('Task一覧 異常系（10本）', () => {
  it('一覧取得失敗を表示し再読み込みで復旧する', async () => {
    setup(page(), vi.fn().mockRejectedValueOnce(new Error('取得失敗')).mockResolvedValue(page()))
    expect(await screen.findByRole('alert')).toHaveTextContent('取得失敗')
    fireEvent.click(screen.getByRole('button', { name: '再読み込み' })); await loaded()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('作成失敗時に入力を保持して再試行できる', async () => {
    const { api } = setup(); await loaded(); api.createTask.mockRejectedValueOnce(new Error('作成失敗'))
    submit('再試行するTask'); expect(await screen.findByRole('alert')).toHaveTextContent('作成失敗')
    expect(screen.getByLabelText('Taskのタイトル')).toHaveValue('再試行するTask')
    submit('再試行するTask'); await screen.findByText('Taskを追加しました。')
  })
  it('編集失敗時に編集内容を保持する', async () => {
    const { api } = setup(); await edit(); api.updateTask.mockRejectedValueOnce(new Error('更新失敗'))
    submit('編集中'); expect(await screen.findByRole('alert')).toHaveTextContent('更新失敗')
    expect(screen.getByLabelText('Taskのタイトル')).toHaveValue('編集中')
    expect(screen.getByRole('button', { name: '変更を保存' })).toBeEnabled()
  })
  it('状態更新失敗時に元のチェック状態を保持する', async () => {
    const { api } = setup(); await loaded(); api.updateTask.mockRejectedValueOnce(new Error('状態更新失敗'))
    fireEvent.click(screen.getByRole('checkbox'))
    expect(await screen.findByRole('alert')).toHaveTextContent('状態更新失敗')
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })
  it('削除失敗時にダイアログとTaskを保持する', async () => {
    const { api } = setup(); const dialog = await openDelete(); api.deleteTask.mockRejectedValueOnce(new Error('削除失敗'))
    fireEvent.click(within(dialog).getByRole('button', { name: '削除する' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('削除失敗')
    expect(screen.getByText(task.title)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '削除する' })).toBeEnabled()
  })
  it('空白のみのタイトルを送信しない', async () => {
    const { api } = setup(); await loaded(); submit('   ')
    expect(await screen.findByRole('alert')).toHaveTextContent('タイトルを入力')
    expect(api.createTask).not.toHaveBeenCalled()
  })
  it('編集時の空タイトルを送信しない', async () => {
    const { api } = setup(); await edit(); submit('')
    expect(await screen.findByRole('alert')).toHaveTextContent('タイトルを入力')
    expect(api.updateTask).not.toHaveBeenCalled()
  })
  it('一覧APIの通信切断を画面に表示する', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    setup(page(), vi.fn().mockImplementation(createApi('test-token').getTasks))
    expect(await screen.findByRole('alert')).toHaveTextContent('APIに接続できません')
  })
  it('ユーザー切り替え後に前ユーザーのキャッシュを表示しない', async () => {
    const { api, client, view } = setup(); await loaded()
    api.getTasks.mockResolvedValue(page([]))
    view.rerender(<QueryClientProvider client={client}><TasksPage key="user-b" api={api} userId="user-b" /></QueryClientProvider>)
    await screen.findByText('Taskはまだありません')
    expect(screen.queryByText(task.title)).not.toBeInTheDocument()
    expect(client.getQueryData(['tasks', 'user-a', 1])).toEqual(page())
    expect(client.getQueryData(['tasks', 'user-b', 1])).toEqual(page([]))
  })
  it('作成処理中は操作を無効にして二重送信を防ぐ', async () => {
    const { api } = setup(); await loaded(); api.createTask.mockImplementation(() => new Promise(() => {}))
    submit('保存待ち')
    await waitFor(() => expect(screen.getByRole('button', { name: '保存中…' })).toBeDisabled())
    expect(screen.getByLabelText('Taskのタイトル')).toBeDisabled()
    expect(screen.getByRole('checkbox')).toBeDisabled()
    expect(screen.getByRole('button', { name: `削除: ${task.title}` })).toBeDisabled()
    expect(screen.getByRole('button', { name: '再読み込み' })).toBeDisabled()
    expect(api.createTask).toHaveBeenCalledTimes(1)
  })
})

describe('Task一覧 境界チェック（5本）', () => {
  it('タイトルが最小の1文字なら作成できる', async () => {
    const { api } = setup(); await loaded(); submit('あ'); await screen.findByText('Taskを追加しました。')
    expect(api.createTask).toHaveBeenCalledExactlyOnceWith('あ')
  })
  it('タイトルが上限の200文字なら作成できる', async () => {
    const { api } = setup(); await loaded(); submit('あ'.repeat(200)); await screen.findByText('Taskを追加しました。')
    expect(api.createTask).toHaveBeenCalledExactlyOnceWith('あ'.repeat(200))
  })
  it('タイトルが上限超過の201文字なら送信しない', async () => {
    const { api } = setup(); await loaded(); submit('あ'.repeat(201))
    expect(await screen.findByRole('alert')).toHaveTextContent('200文字以内')
    expect(api.createTask).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Taskのタイトル')).toHaveAttribute('maxlength', '200')
  })
  it('全20件ではページ切り替えを表示しない', async () => {
    setup(page(Array.from({ length: 20 }, (_, i) => ({ ...task, id: `task-${i}`, title: `Task ${i}` }))))
    await screen.findByText('20件のTask')
    expect(screen.getAllByRole('listitem')).toHaveLength(20)
    expect(screen.queryByRole('navigation', { name: 'Taskのページ' })).not.toBeInTheDocument()
  })
  it('全21件では2ページ目へ移動し最後の1件の削除で1ページ目に戻る', async () => {
    const { api } = setup(page([task], 21)); await loaded()
    expect(screen.getByRole('button', { name: '前のページ' })).toBeDisabled()
    api.getTasks.mockResolvedValue(page([task], 21, 2))
    fireEvent.click(screen.getByRole('button', { name: '次のページ' }))
    await screen.findByText('2 / 2')
    expect(api.getTasks).toHaveBeenLastCalledWith(2)
    expect(screen.getByRole('button', { name: '次のページ' })).toBeDisabled()
    const dialog = await openDelete(); api.getTasks.mockResolvedValue(page([task], 20))
    fireEvent.click(within(dialog).getByRole('button', { name: '削除する' }))
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Taskのページ' })).not.toBeInTheDocument())
    expect(api.getTasks).toHaveBeenLastCalledWith(1)
  })
})

describe('削除ダイアログのキャンセル操作', () => {
  it('待機中のcancelイベントで削除せずダイアログを閉じる', async () => {
    const { api } = setup()
    const dialog = await openDelete()
    // Escapeキーでブラウザが発行するcancelイベントを再現する。
    const event = new Event('cancel', { cancelable: true })
    fireEvent(dialog, event)
    expect(event.defaultPrevented).toBe(true)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(api.deleteTask).not.toHaveBeenCalled()
    expect(screen.getByText(task.title)).toBeInTheDocument()
  })

  it('削除処理中はcancelイベントとボタン操作を受け付けず完了を待つ', async () => {
    const { api } = setup()
    const dialog = await openDelete()
    let finishDelete!: () => void
    api.deleteTask.mockImplementation(() => new Promise<void>(resolve => { finishDelete = resolve }))
    fireEvent.click(within(dialog).getByRole('button', { name: '削除する' }))
    const deleteButton = await within(dialog).findByRole('button', { name: '削除中…' })
    const cancelButton = within(dialog).getByRole('button', { name: 'キャンセル' })
    expect(deleteButton).toBeDisabled()
    expect(cancelButton).toBeDisabled()
    const event = new Event('cancel', { cancelable: true })
    fireEvent(dialog, event)
    expect(event.defaultPrevented).toBe(true)
    fireEvent.click(cancelButton)
    fireEvent.click(deleteButton)
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(api.deleteTask).toHaveBeenCalledExactlyOnceWith(task.id)
    api.getTasks.mockResolvedValue(page([]))
    finishDelete()
    await screen.findByText('Taskはまだありません')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
