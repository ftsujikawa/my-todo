import { useState } from 'react'
import { titleSchema } from '../api/client'

interface Props { initialTitle?: string; pending: boolean; onSubmit: (title: string) => void; onCancel?: () => void }
export function TaskForm({ initialTitle = '', pending, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(initialTitle)
  const [error, setError] = useState('')
  return <form className="task-form" onSubmit={event => {
    event.preventDefault()
    const result = titleSchema.safeParse(title)
    if (!result.success) { setError(result.error.issues[0]?.message ?? '入力内容を確認してください。'); return }
    setError('')
    onSubmit(result.data)
  }}>
    <label>Taskのタイトル<input autoFocus={!!onCancel} value={title} maxLength={200} onChange={event => setTitle(event.target.value)} placeholder="次に取り組むことを入力" disabled={pending} required aria-invalid={!!error} /></label>
    {error && <p role="alert" className="error">{error}</p>}
    <div className="form-actions"><button disabled={pending}>{pending ? '保存中…' : onCancel ? '変更を保存' : 'Taskを追加'}</button>{onCancel && <button type="button" className="secondary" onClick={onCancel} disabled={pending}>キャンセル</button>}</div>
  </form>
}
