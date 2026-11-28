import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApi } from '../src/api/client'

const task = { id: '11111111-1111-4111-8111-111111111111', title: 'Task', status: 'todo', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
const session = { accessToken: 'test-session', tokenType: 'Bearer', expiresIn: 3600, user: { id: task.id, email: 'a@example.com', createdAt: task.createdAt, updatedAt: task.updatedAt } }
const page = { items: [task], page: 1, limit: 20, total: 1 }
const credentials = { email: 'a@example.com', password: 'test-only-password' }
const responseError = 'APIからの応答形式が正しくありません。'
afterEach(() => vi.unstubAllGlobals())

// Every success response path must validate its payload, not just cast its type.
const methods = [
  { name: 'register', status: 201, body: session, call: () => createApi().register(credentials) },
  { name: 'login', status: 200, body: session, call: () => createApi().login(credentials) },
  { name: 'getTasks', status: 200, body: page, call: () => createApi().getTasks(1) },
  { name: 'getTask', status: 200, body: task, call: () => createApi().getTask(task.id) },
  { name: 'createTask', status: 201, body: task, call: () => createApi().createTask('Task') },
  { name: 'updateTask', status: 200, body: task, call: () => createApi().updateTask(task.id, { status: 'done' }) },
]
describe('APIレスポンスの検証', () => {
  it.each(methods)('$nameは不正な成功レスポンスを拒否する', async ({ status, call }) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status })))
    await expect(call()).rejects.toThrow(responseError)
  })
  it.each(methods)('$nameは契約と異なる成功ステータスを拒否する', async ({ status, body, call }) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { status: status === 200 ? 201 : 200 })))
    await expect(call()).rejects.toThrow(responseError)
  })
  it.each([
    ['不正なUUID', { ...task, id: 'invalid' }],
    ['不正な状態', { ...task, status: 'pending' }],
    ['不正な日時', { ...task, createdAt: 'invalid' }],
    ['必須タイトルの欠落', { ...task, title: undefined }],
  ])('%sのTaskを拒否する', async (_, body) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)))
    await expect(createApi().getTask(task.id)).rejects.toThrow(responseError)
  })
  it('一覧内の不正なTaskを拒否する', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...page, items: [{ ...task, status: 'invalid' }] })))
    await expect(createApi().getTasks(1)).rejects.toThrow(responseError)
  })
  it.each([
    { ...page, page: 0 }, { ...page, limit: 101 }, { ...page, total: -1 },
  ])('不正なページング情報を拒否する: %j', async body => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)))
    await expect(createApi().getTasks(1)).rejects.toThrow(responseError)
  })
  it.each([
    { ...session, tokenType: 'Basic' }, { ...session, expiresIn: 0 },
    { ...session, accessToken: '' }, { ...session, user: { ...session.user, email: 'invalid' } },
  ])('不正な認証レスポンスを拒否する: %#', async body => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)))
    await expect(createApi().login(credentials)).rejects.toThrow(responseError)
  })
  it('JSONとして解釈できない本文を安全なメッセージに変換する', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('internal-detail')))
    await expect(createApi().getTask(task.id)).rejects.toThrow(responseError)
  })
  it('JSONが必要なAPIで204を受け取った場合は拒否する', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
    await expect(createApi().getTasks(1)).rejects.toThrow(responseError)
  })
  it('削除では204のみ許容しJSON解析を行わない', async () => {
    const response = new Response(null, { status: 204 })
    const parse = vi.spyOn(response, 'json')
    const fetchMock = vi.fn().mockResolvedValueOnce(response).mockResolvedValueOnce(Response.json({}))
    vi.stubGlobal('fetch', fetchMock)
    await expect(createApi().deleteTask(task.id)).resolves.toBeUndefined()
    expect(parse).not.toHaveBeenCalled()
    await expect(createApi().deleteTask(task.id)).rejects.toThrow(responseError)
  })
  it('応答の追加フィールドを許容する', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...task, futureField: true })))
    expect(await createApi().getTask(task.id)).toEqual(task)
  })
})

describe('空の更新の拒否', () => {
  it.each([{}, { title: undefined }, { status: undefined }, { title: undefined, status: undefined }])('JSON変換後に空になる更新は送信しない: %j', input => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(() => createApi().updateTask(task.id, input)).toThrow('更新内容を入力')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('片方がundefinedでも有効な更新内容があれば送信する', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ...task, status: 'done' }))
    vi.stubGlobal('fetch', fetchMock)
    await createApi().updateTask(task.id, { title: undefined, status: 'done' })
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ status: 'done' }) }))
  })
})
