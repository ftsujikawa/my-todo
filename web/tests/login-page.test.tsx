import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@testing-library/jest-dom/vitest'
import { createApi, type Session } from '../src/api/client'
import { LoginPage } from '../src/pages/LoginPage'

const clients: QueryClient[] = []
afterEach(() => {
  cleanup()
  clients.splice(0).forEach(client => client.clear())
})
const session: Session = { accessToken: 'test-session', tokenType: 'Bearer', expiresIn: 3600, user: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'a@example.com', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' } }
function setup(notice = '') {
  const api = { ...createApi(), login: vi.fn().mockResolvedValue(session), register: vi.fn().mockResolvedValue(session) }
  const onLogin = vi.fn()
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  clients.push(client)
  render(<QueryClientProvider client={client}><LoginPage api={api} onLogin={value => onLogin(value)} notice={notice} /></QueryClientProvider>)
  return { api, onLogin }
}
function submit(email = 'a@example.com', password = 'test-only-password') {
  fireEvent.change(screen.getByLabelText('メールアドレス'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('パスワード'), { target: { value: password } })
  fireEvent.submit(screen.getByLabelText('メールアドレス').closest('form')!)
}
const register = () => fireEvent.click(screen.getByRole('button', { name: 'はじめての方はアカウントを作成' }))

describe('LoginPage', () => {
  it('通知を表示して正規化した入力でログインする', async () => {
    const { api, onLogin } = setup('セッションが終了しました。')
    expect(screen.getByRole('status')).toHaveTextContent('セッションが終了しました。')
    expect(screen.getByLabelText('パスワード')).toHaveAttribute('autocomplete', 'current-password')
    submit('A@EXAMPLE.COM')
    await waitFor(() => expect(onLogin).toHaveBeenCalledExactlyOnceWith(session))
    expect(api.login).toHaveBeenCalledExactlyOnceWith({ email: 'a@example.com', password: 'test-only-password' })
    expect(api.register).not.toHaveBeenCalled()
  })

  it('登録モードでアカウントを作成する', async () => {
    const { api, onLogin } = setup()
    register()
    expect(screen.getByRole('heading', { name: 'アカウントを作成' })).toBeInTheDocument()
    expect(screen.getByLabelText('パスワード')).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByRole('button', { name: '登録してはじめる' })).toBeEnabled()
    submit()
    await waitFor(() => expect(onLogin).toHaveBeenCalledExactlyOnceWith(session))
    expect(api.register).toHaveBeenCalledExactlyOnceWith({ email: 'a@example.com', password: 'test-only-password' })
    expect(api.login).not.toHaveBeenCalled()
  })

  it.each([
    ['メールアドレス不正', 'invalid', 'test-only-password'],
    ['パスワードが8文字未満', 'a@example.com', 'short'],
    ['パスワードが72バイト超過', 'a@example.com', 'あ'.repeat(25)],
  ])('%sの場合はAPIを呼ばず、入力修正後はログインできる', async (_, email, password) => {
    const { api, onLogin } = setup()
    submit(email, password)
    expect(screen.getByRole('alert')).toHaveTextContent('有効なメールアドレスと8文字以上・72バイト以内')
    expect(api.login).not.toHaveBeenCalled()
    expect(api.register).not.toHaveBeenCalled()
    expect(onLogin).not.toHaveBeenCalled()
    submit()
    await waitFor(() => expect(onLogin).toHaveBeenCalledExactlyOnceWith(session))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('モード切り替えで入力エラーを解除しログインへ戻れる', () => {
    setup()
    submit('invalid')
    expect(screen.getByRole('alert')).toBeInTheDocument()
    register()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'アカウントをお持ちの方はログイン' }))
    expect(screen.getByRole('heading', { name: 'ログイン' })).toBeInTheDocument()
    expect(screen.getByLabelText('パスワード')).toHaveAttribute('autocomplete', 'current-password')
  })

  it('登録APIの失敗を表示しモード切り替えで解除する', async () => {
    const { api, onLogin } = setup()
    api.register.mockRejectedValueOnce(new Error('登録に失敗しました。'))
    register(); submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('登録に失敗しました。')
    expect(onLogin).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'アカウントをお持ちの方はログイン' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    submit()
    await waitFor(() => expect(onLogin).toHaveBeenCalledExactlyOnceWith(session))
  })

  it('認証中は入力・送信・モード切り替えを無効にし二重送信を防ぐ', async () => {
    const { api, onLogin } = setup()
    let finishLogin!: (value: Session) => void
    api.login.mockImplementation(() => new Promise<Session>(resolve => { finishLogin = resolve }))
    submit()
    const submitButton = await screen.findByRole('button', { name: '認証中…' })
    const switchButton = screen.getByRole('button', { name: 'はじめての方はアカウントを作成' })
    expect(submitButton).toBeDisabled()
    expect(switchButton).toBeDisabled()
    expect(screen.getByLabelText('メールアドレス')).toBeDisabled()
    expect(screen.getByLabelText('パスワード')).toBeDisabled()
    fireEvent.click(submitButton); fireEvent.click(switchButton)
    expect(api.login).toHaveBeenCalledTimes(1)
    expect(api.register).not.toHaveBeenCalled()
    expect(onLogin).not.toHaveBeenCalled()
    finishLogin(session)
    await waitFor(() => expect(onLogin).toHaveBeenCalledExactlyOnceWith(session))
    expect(screen.getByRole('button', { name: 'ログイン' })).toBeEnabled()
  })
})


describe('ログイン入力の境界値', () => {
  it.each([
    ['最小8文字', 'a'.repeat(8)],
    ['ASCIIで上限72バイト', 'a'.repeat(72)],
    ['日本語で上限72バイト', 'あ'.repeat(24)],
  ])('%sのパスワードを変更せず送信する', async (_, password) => {
    const { api, onLogin } = setup()
    submit('a@example.com', password)
    await waitFor(() => expect(onLogin).toHaveBeenCalledExactlyOnceWith(session))
    expect(api.login).toHaveBeenCalledExactlyOnceWith({ email: 'a@example.com', password })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('日本語とASCIIの合計73バイトは登録前に拒否する', () => {
    const { api, onLogin } = setup()
    register()
    submit('a@example.com', 'あ'.repeat(24) + 'a')
    expect(screen.getByRole('alert')).toHaveTextContent('72バイト以内')
    expect(api.register).not.toHaveBeenCalled()
    expect(onLogin).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: '登録してはじめる' })).toBeEnabled()
  })
})
