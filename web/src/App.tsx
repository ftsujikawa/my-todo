import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { ApiError, createApi } from './api/client'
import type { Session } from './api/client'
import { LoginPage } from './pages/LoginPage'
import { TasksPage } from './pages/TasksPage'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [notice, setNotice] = useState('')
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 1 } } }))
  function logout(expired = false) {
    setSession(null); setNotice(expired ? 'セッションが終了しました。再ログインしてください。' : 'ログアウトしました。'); client.clear()
  }
  const api = createApi(session?.accessToken, () => logout(true))
  return <QueryClientProvider client={client}><BrowserRouter><header className="site-header"><Link className="brand" to="/tasks"><span className="brand-icon" aria-hidden="true">✓</span>Task Manager</Link>{session && <div className="account"><span>{session.user.email}</span><button className="secondary" onClick={() => logout()}>ログアウト</button></div>}</header>
    <Routes><Route path="/login" element={session ? <Navigate to="/tasks" replace /> : <LoginPage api={api} notice={notice} onLogin={value => { client.clear(); setNotice(''); setSession(value) }} />} /><Route path="/tasks" element={session ? <TasksPage key={session.user.id} api={api} userId={session.user.id} /> : <Navigate to="/login" replace />} /><Route path="*" element={<Navigate to={session ? '/tasks' : '/login'} replace />} /></Routes>
  </BrowserRouter></QueryClientProvider>
}
