import { randomBytes, randomUUID } from 'node:crypto'
import { test, expect, type Page } from '@playwright/test'
import type { Session } from '../src/api/client'

async function register(page: Page) {
  const credentials = { email: `${randomUUID()}@example.com`, password: randomBytes(12).toString('hex') }
  await page.goto('/login')
  await page.getByRole('button', { name: 'はじめての方はアカウントを作成' }).click()
  await page.getByLabel('メールアドレス').fill(credentials.email)
  await page.getByLabel('パスワード').fill(credentials.password)
  const response = page.waitForResponse(r => r.url().endsWith('/api/auth/register') && r.request().method() === 'POST')
  await page.getByRole('button', { name: '登録してはじめる' }).click()
  const result = await response
  expect(result.status()).toBe(201)
  const session: Session = await result.json()
  await expect(page.getByRole('heading', { name: 'Task一覧' })).toBeVisible()
  return { ...credentials, session }
}
async function login(page: Page, credentials: { email: string; password: string }) {
  await page.getByLabel('メールアドレス').fill(credentials.email)
  await page.getByLabel('パスワード').fill(credentials.password)
  await page.getByRole('button', { name: 'ログイン', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Task一覧' })).toBeVisible()
}
async function add(page: Page, title: string) {
  await page.getByLabel('Taskのタイトル').fill(title)
  await page.getByRole('button', { name: 'Taskを追加' }).click()
  await expect(page.getByText(title, { exact: true })).toBeVisible()
  await expect(page.getByLabel('Taskのタイトル')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Taskを追加' })).toBeEnabled()
}

// Browser accessible names can insert whitespace between inline elements.
// Scope by the exact title first, then identify the action within that row.
function taskAction(page: Page, title: string, action: '編集' | '削除') {
  return page.getByRole('listitem').filter({ has: page.getByText(title, { exact: true }) })
    .getByRole('button', { name: new RegExp(`^${action}\\s*:`) })
}

test('未認証のTask一覧アクセスをログインへ転送する', async ({ page }) => {
  await page.goto('/tasks')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'ログイン', exact: true })).toBeVisible()
  await expect(page.getByLabel('Taskのタイトル')).toHaveCount(0)
})

test('登録・CRUD・Escapeで削除キャンセル・削除完了', async ({ page }) => {
  await register(page)
  await expect(page.getByText('Taskはまだありません', { exact: true })).toBeVisible()
  await add(page, 'ブラウザで作成')
  await taskAction(page, 'ブラウザで作成', '編集').click()
  await expect(page.getByLabel('Taskのタイトル')).toBeFocused()
  await page.getByLabel('Taskのタイトル').fill('ブラウザで編集')
  await page.getByRole('button', { name: '変更を保存' }).click()
  await expect(page.getByText('ブラウザで編集', { exact: true })).toBeVisible()
  await page.getByRole('checkbox').click()
  await expect(page.getByRole('checkbox')).toBeChecked()
  await expect(page.getByText('完了', { exact: true })).toBeVisible()
  await expect(page.getByRole('checkbox')).toBeEnabled()
  await page.getByRole('checkbox').click()
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await expect(page.getByText('未完了', { exact: true })).toBeVisible()
  await expect(taskAction(page, 'ブラウザで編集', '削除')).toBeEnabled()
  await taskAction(page, 'ブラウザで編集', '削除').click()
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Taskを削除しますか？')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('ブラウザで編集', { exact: true })).toBeVisible()
  await taskAction(page, 'ブラウザで編集', '削除').click()
  await page.getByRole('dialog').getByRole('button', { name: '削除する' }).click()
  await expect(page.getByText('Taskはまだありません', { exact: true })).toBeVisible()
})

test('ユーザー切り替えで表示を分離し直接の取得・更新・削除を拒否する', async ({ page }) => {
  const first = await register(page)
  await add(page, 'Aの非公開Task')
  const firstHeaders = { Authorization: `Bearer ${first.session.accessToken}` }
  const list = await page.request.get('/api/tasks', { headers: firstHeaders })
  expect(list.status()).toBe(200)
  const { items } = await list.json() as { items: { id: string }[] }
  const id = items[0]!.id
  await page.getByRole('button', { name: 'ログアウト' }).click()
  const second = await register(page)
  await expect(page.getByText('Taskはまだありません', { exact: true })).toBeVisible()
  await expect(page.getByText('Aの非公開Task', { exact: true })).toHaveCount(0)
  const headers = { Authorization: `Bearer ${second.session.accessToken}` }
  expect((await page.request.get(`/api/tasks/${id}`, { headers })).status()).toBe(404)
  expect((await page.request.patch(`/api/tasks/${id}`, { headers, data: { title: '不正変更' } })).status()).toBe(404)
  expect((await page.request.delete(`/api/tasks/${id}`, { headers })).status()).toBe(404)
  await add(page, 'Bの非公開Task')
  await page.getByRole('button', { name: 'ログアウト' }).click()
  await login(page, first)
  await expect(page.getByText('Aの非公開Task', { exact: true })).toBeVisible()
  await expect(page.getByText('Bの非公開Task', { exact: true })).toHaveCount(0)
})

test('ブラウザ再読み込みで再ログインが必要になりデータは再ログイン後に残る', async ({ page }) => {
  const credentials = await register(page)
  await add(page, '保存済みTask')
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  await page.reload()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('保存済みTask', { exact: true })).toHaveCount(0)
  await login(page, credentials)
  await expect(page.getByText('保存済みTask', { exact: true })).toBeVisible()
})

test('遅延した一覧はLoadingを表示し解放後にEmptyへ切り替わる', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/tasks?*', async route => { await gate; await route.continue() })
  try {
    await register(page)
    await expect(page.getByText('Taskを読み込み中…', { exact: true })).toBeVisible()
    await expect(page.getByText('Taskはまだありません', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '再読み込み' })).toBeDisabled()
  } finally { release() }
  await expect(page.getByText('Taskはまだありません', { exact: true })).toBeVisible()
  await expect(page.getByText('Taskを読み込み中…', { exact: true })).toHaveCount(0)
})

test('一覧の500から再読み込みで復旧できる', async ({ page }) => {
  await page.route('**/api/tasks?*', route => route.fulfill({ status: 500, json: { error: { code: 'INTERNAL_ERROR' } } }))
  await register(page)
  await expect(page.getByRole('alert')).toContainText('APIエラーが発生')
  await expect(page.getByText('Taskを読み込み中…', { exact: true })).toHaveCount(0)
  await page.unroute('**/api/tasks?*')
  await page.getByRole('button', { name: '再読み込み' }).click()
  await expect(page.getByText('Taskはまだありません', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await add(page, '復旧後のTask')
})

test('空白入力のValidationエラーからEnterキーで修正・作成できる', async ({ page }) => {
  await register(page)
  await page.getByLabel('Taskのタイトル').fill('   ')
  await page.getByLabel('Taskのタイトル').press('Enter')
  await expect(page.getByRole('alert')).toContainText('タイトルを入力')
  await expect(page.getByLabel('Taskのタイトル')).toHaveAttribute('aria-invalid', 'true')
  await page.getByLabel('Taskのタイトル').fill('Enterで作成')
  await page.getByLabel('Taskのタイトル').press('Enter')
  await expect(page.getByText('Enterで作成', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByLabel('Taskのタイトル')).toHaveAttribute('aria-invalid', 'false')
})

test('状態更新の401で認証を解除しTaskを消去する', async ({ page }) => {
  await register(page)
  await add(page, 'セッション内のTask')
  await page.route('**/api/tasks/*', route => route.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED' } } }))
  // A 401 prevents the update: assert navigation rather than a checked state.
  await page.getByRole('checkbox').click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('status')).toContainText('セッションが終了')
  await expect(page.getByText('セッション内のTask', { exact: true })).toHaveCount(0)
})

test('21件のページ送りと最終ページの削除後に1ページ目へ戻る', async ({ page }) => {
  const { session } = await register(page)
  for (let index = 0; index < 21; index++) {
    const result = await page.request.post('/api/tasks', { headers: { Authorization: `Bearer ${session.accessToken}` }, data: { title: `ページングTask ${index}` } })
    expect(result.status()).toBe(201)
  }
  await page.getByRole('button', { name: '再読み込み' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(20)
  await page.getByRole('button', { name: '次のページ' }).click()
  await expect(page.getByText('2 / 2', { exact: true })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('button', { name: '次のページ' })).toBeDisabled()
  await page.getByRole('listitem').getByRole('button', { name: /^削除\s*:/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: '削除する' }).click()
  await expect(page.getByText('20件のTask', { exact: true })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(20)
  await expect(page.getByRole('navigation', { name: 'Taskのページ' })).toHaveCount(0)
})

test('誤ったパスワードで認証エラーを表示し正しい入力で再試行できる', async ({ page }) => {
  const credentials = await register(page)
  await page.getByRole('button', { name: 'ログアウト' }).click()
  await page.getByLabel('メールアドレス').fill(credentials.email)
  await page.getByLabel('パスワード').fill('incorrect-password')
  await page.getByRole('button', { name: 'ログイン', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('認証に失敗')
  await expect(page.getByRole('button', { name: 'ログイン', exact: true })).toBeEnabled()
  await expect(page).toHaveURL(/\/login$/)
  await login(page, credentials)
  await expect(page.getByText('Taskはまだありません', { exact: true })).toBeVisible()
})
