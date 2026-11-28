import type { Task } from '../api/client'
interface Props { tasks: Task[]; busy: boolean; onEdit: (task: Task) => void; onDelete: (task: Task) => void; onToggle: (task: Task) => void }
export function TaskList({ tasks, busy, onEdit, onDelete, onToggle }: Props) {
  return <ul className="task-list">{tasks.map(task => <li key={task.id}>
    <input type="checkbox" checked={task.status === 'done'} disabled={busy} aria-label={`${task.title}を${task.status === 'done' ? '未完了' : '完了'}にする`} onChange={() => onToggle(task)} />
    <div className="task-content"><span className={task.status === 'done' ? 'completed' : ''}>{task.title}</span><small>{task.status === 'done' ? '完了' : '未完了'}</small></div>
    <div className="row-actions"><button className="secondary" disabled={busy} onClick={() => onEdit(task)}>編集<span className="sr-only">: {task.title}</span></button><button className="danger" disabled={busy} onClick={() => onDelete(task)}>削除<span className="sr-only">: {task.title}</span></button></div>
  </li>)}</ul>
}
