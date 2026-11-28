import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { Api, Session } from '../api/client'
import { credentialsSchema } from '../api/client'

export function LoginPage({ api, onLogin, notice }: { api: Api; onLogin: (session: Session) => void; notice: string }) {
  const [registering, setRegistering] = useState(false)
  const [validation, setValidation] = useState('')
  const mutation = useMutation({ mutationFn: (input: { email: string; password: string }) => registering ? api.register(input) : api.login(input), onSuccess: onLogin })
  return <main className="login-layout"><section className="intro"><span className="eyebrow">YOUR DAILY WORKSPACE</span><h1>やることを、<br />ひとつずつ。</h1><p>Taskを整理して、今日の仕事を進めましょう。</p><div className="intro-line" /><p className="intro-note">小さな完了を、大きな前進へ。</p></section>
    <section className="card login-card"><span className="eyebrow">TASK MANAGER</span><h2>{registering ? 'アカウントを作成' : 'ログイン'}</h2><p className="muted">{registering ? 'メールアドレスとパスワードを登録してください。' : '自分のTaskを確認しましょう。'}</p>
      {notice && <p className="notice" role="status">{notice}</p>}
      <form onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const input = credentialsSchema.safeParse({ email: data.get('email'), password: data.get('password') })
        if (!input.success) { setValidation('有効なメールアドレスと8文字以上・72バイト以内のパスワードを入力してください。'); return }
        setValidation(''); mutation.mutate(input.data)
      }}>
        <label>メールアドレス<input name="email" type="email" autoComplete="username" required maxLength={254} disabled={mutation.isPending} placeholder="you@example.com" /></label>
        <label>パスワード<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={8} disabled={mutation.isPending} /></label>
        <p className="hint">8文字以上・72バイト以内</p>
        {(validation || mutation.error) && <p className="error" role="alert">{validation || mutation.error?.message}</p>}
        <button className="full-width" disabled={mutation.isPending}>{mutation.isPending ? '認証中…' : registering ? '登録してはじめる' : 'ログイン'}</button>
      </form>
      <button className="text-button" disabled={mutation.isPending} onClick={() => { setRegistering(!registering); setValidation(''); mutation.reset() }}>{registering ? 'アカウントをお持ちの方はログイン' : 'はじめての方はアカウントを作成'}</button>
      <p className="hint">ページを再読み込みすると再ログインが必要です。</p>
    </section></main>
}
