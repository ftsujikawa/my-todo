import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Api, Task } from '../api/client'
import { TaskForm } from '../components/TaskForm'
import { DeleteDialog } from '../components/DeleteDialog'
import { TaskList } from '../components/TaskList'

export function TasksPage({ api, userId }: { api: Api; userId: string }) {
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Task | null>(null)
  const [deleting, setDeleting] = useState<Task | null>(null)
  const [message, setMessage] = useState('')
  const [formVersion, setFormVersion] = useState(0)
  const query = useQuery({ queryKey: ['tasks', userId, page], queryFn: () => api.getTasks(page) })
  const mutation = useMutation({
    mutationFn: async (action: { type: 'create'; title: string } | { type: 'update'; id: string; title?: string; status?: Task['status'] } | { type: 'delete'; id: string }): Promise<void> => {
      if (action.type === 'create') { await api.createTask(action.title); return }
      if (action.type === 'delete') return api.deleteTask(action.id)
      const { id, title, status } = action
      await api.updateTask(id, { ...(title === undefined ? {} : { title }), ...(status === undefined ? {} : { status }) })
    },
    onMutate: () => setMessage(''),
    onSuccess: async (_, action) => {
      setMessage(action.type === 'delete' ? 'Taskを削除しました。' : action.type === 'create' ? 'Taskを追加しました。' : 'Taskを更新しました。')
      setEditing(null); setDeleting(null)
      if (action.type === 'create') { setFormVersion(value => value + 1); setPage(1) }
      if (action.type === 'delete' && query.data?.items.length === 1 && page > 1) setPage(page - 1)
      await client.invalidateQueries({ queryKey: ['tasks', userId] })
    },
  })
  const busy = mutation.isPending
  return <main className="workspace"><div className="page-heading"><div><span className="eyebrow">MY WORKSPACE</span><h1>Task一覧</h1><p className="muted">今日取り組むことを整理しましょう。</p></div><span className="count">{query.data ? `${query.data.total}件のTask` : '読み込み中…'}</span></div>
    <div className="workspace-grid"><section className="card composer"><h2>{editing ? 'Taskを編集' : '新しいTask'}</h2><p className="muted">{editing ? 'タイトルを変更して保存できます。' : 'やることをひとつ追加しましょう。'}</p><TaskForm key={editing?.id ?? formVersion} initialTitle={editing?.title} pending={busy} onSubmit={title => mutation.mutate(editing ? { type: 'update', id: editing.id, title } : { type: 'create', title })} onCancel={editing ? () => { setEditing(null); mutation.reset() } : undefined} /></section>
    <section className="card list-panel"><div className="list-heading"><h2>あなたのTask</h2><button className="secondary" disabled={query.isFetching || busy} onClick={() => void query.refetch()}>再読み込み</button></div>
      {message && <p className="success" role="status">{message}</p>}
      {mutation.error && <p className="error" role="alert">{mutation.error.message}</p>}
      {query.isPending && <p className="empty" role="status">Taskを読み込み中…</p>}
      {query.isError && <p className="error" role="alert">{query.error.message}</p>}
      {query.isSuccess && query.data.items.length === 0 && <div className="empty"><span className="empty-icon" aria-hidden="true">✓</span><h3>Taskはまだありません</h3><p>新しいTaskを追加して、はじめましょう。</p></div>}
      {query.isSuccess && <TaskList tasks={query.data.items} busy={busy} onEdit={task => { setEditing(task); mutation.reset(); setMessage('') }} onDelete={task => { setDeleting(task); mutation.reset() }} onToggle={task => mutation.mutate({ type: 'update', id: task.id, status: task.status === 'done' ? 'todo' : 'done' })} />}
      {query.data && query.data.total > 20 && <nav className="pagination" aria-label="Taskのページ"><button className="secondary" disabled={page === 1 || busy} onClick={() => setPage(page - 1)}>前のページ</button><span>{page} / {Math.ceil(query.data.total / 20)}</span><button className="secondary" disabled={page * 20 >= query.data.total || busy} onClick={() => setPage(page + 1)}>次のページ</button></nav>}
    </section></div>
    {deleting && <DeleteDialog task={deleting} busy={busy} error={mutation.error?.message} onCancel={() => setDeleting(null)} onDelete={() => mutation.mutate({ type: 'delete', id: deleting.id })} />}
  </main>
}
