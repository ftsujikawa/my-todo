import { useEffect, useRef } from 'react'
import type { Task } from '../api/client'

export function DeleteDialog({ task, busy, error, onCancel, onDelete }: { task: Task; busy: boolean; error?: string; onCancel: () => void; onDelete: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className="card modal" aria-labelledby="delete-title" aria-describedby="delete-description" onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}><h2 id="delete-title">Taskを削除しますか？</h2><p id="delete-description">「{task.title}」は削除すると元に戻せません。</p>{error && <p role="alert" className="error">{error}</p>}<div className="form-actions"><button autoFocus className="secondary" disabled={busy} onClick={onCancel}>キャンセル</button><button className="danger" disabled={busy} onClick={onDelete}>{busy ? '削除中…' : '削除する'}</button></div></dialog>
}
