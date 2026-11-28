# Task Management API

## Goal

認証済みユーザーが、自分自身のTaskを安全にCRUDできるAPIを実装する。

## Non-goals

SNSログイン、管理者画面、リアルタイム同期、フロントエンド、本番デプロイ、
Taskの説明・期限・検索、リフレッシュトークン、ログアウト、メール認証、パスワード再設定。

## Tech Stack

Node.js、TypeScript（strict）、Fastify、Prisma ORM 7.10.1、PostgreSQL、Zod、bcrypt、JWT、Vitest、ESLint。
Prisma CLI・Client・PostgreSQLアダプターは同じ版を使用する。

## Data Model

| Model | Fields |
| --- | --- |
| User | `id: UUID`、`email: varchar(254), unique`、`passwordHash: varchar(255)`、`createdAt`、`updatedAt` |
| Task | `id: UUID`、`title: varchar(200)`、`status: todo / done`、`userId: UUID`、`createdAt`、`updatedAt` |

全フィールド必須。TaskはUserに所属し、User削除時にCascadeで削除する。
Taskの初期状態はtodo。IDはPrismaで生成し、日時はタイムゾーン付き・ミリ秒精度で保存する。
一覧用に `userId, createdAt DESC, id DESC` のインデックスを設ける。

## Architecture

Controller / Route → UseCase → Domain / Repository Interface。
Prisma Repository・bcrypt・JWTは外側で実装し、アプリ生成時に依存性を注入する。
DomainはPrismaの生成型に依存せず、UseCaseからDBを直接操作しない。
ControllerはZod検証、UseCase呼び出し、HTTP応答変換のみを担当する。
起動処理をアプリ生成から分離し、終了時にDB接続を閉じる。

### UseCases

`RegisterUser`、`LoginUser`、`GetCurrentUser`、`CreateTask`、`ListTasks`、
`GetTask`、`UpdateTask`、`DeleteTask`。

## API Contract

| Endpoint | Request | Success |
| --- | --- | --- |
| `POST /auth/register` | `{ email, password }` | 201：認証応答 |
| `POST /auth/login` | `{ email, password }` | 200：認証応答 |
| `GET /auth/me` | Bearer JWT | 200：`{ user }` |
| `POST /tasks` | `{ title }`、Bearer JWT | 201：Task |
| `GET /tasks` | `?page=1&limit=20`、Bearer JWT | 200：`{ items, page, limit, total }` |
| `GET /tasks/:id` | UUID、Bearer JWT | 200：Task |
| `PATCH /tasks/:id` | `{ title?, status? }`、Bearer JWT | 200：更新後のTask |
| `DELETE /tasks/:id` | UUID、Bearer JWT | 204：本文なし |

認証応答：`{ user, accessToken, tokenType: "Bearer", expiresIn: 3600 }`。
Userの公開項目：`id, email, createdAt, updatedAt`。
Taskの公開項目：`id, title, status, createdAt, updatedAt`。日時はISO 8601形式。

一覧は本人のTaskだけを `createdAt DESC, id DESC` で返す。
pageは1以上、limitは1〜100。省略時は1／20。DBのオフセット上限は2,147,483,647。
総件数とitemsはRepeatable Readトランザクションで同じスナップショットから取得する。
範囲外ページは空配列と総件数を返す。

### Validation and Errors

- email：前後空白除去・小文字化後、有効なメール形式、254文字以内。
- password：8文字以上・UTF-8で72バイト以内。空白も含めて変換しない。
- title：前後空白除去後1〜200文字。statusはtodoまたはdone。
- 更新bodyはtitle／statusの少なくとも一方を必須にする。
- UUID、body、queryをZodで検証し、未知の項目・重複ページ指定を拒否する。
- 不正入力400、認証失敗401、Task不存在・他ユーザーのTask404、メール重複409。
- エラー本文は `{ error: { code } }`。想定外の障害は500／`INTERNAL_ERROR`とし内部情報を返さない。

## Security Constraints

- パスワードはbcrypt（コスト12）でハッシュ化し、平文保存・ハッシュの公開を禁止する。
- JWTはHS256、有効期限1時間、subはUser ID。秘密鍵は32文字以上の環境変数。
- JWT不正・期限切れ・ユーザー削除済みは401。ログイン失敗応答はメールの存在によらず同一。
- 所有者IDはJWTから決定し、Repositoryの取得・更新・削除条件にも必ず含める。
- 同時登録の重複はDBの一意制約でも防ぎ409へ変換する。
- SecretをCommitせず、パスワード・Authorization・トークンをログに出さない。
- アクセスログはHTTPメソッドと登録済みルートのテンプレートだけを記録し、クエリ・実際のパラメーター・未知のパス・body・ヘッダーを記録しない。
- 本番DBへの接続・本番デプロイは禁止する。
- ログインは同一IPあたり1分間に5回まで。成功・失敗・入力不正を数え、超過時は429／`RATE_LIMIT_EXCEEDED`とRetry-Afterを返す。
- Rate Limitはログインだけに適用し、プロセス内メモリに保持する。転送されたIPヘッダーは信用しない。

## Tests and Done

Unit TestはUseCase・Zod・Repository条件を検証し、HTTP TestはインメモリRepositoryとFastify injectを使用する。
Integration Testは専用PostgreSQLと実Prisma Repositoryで、CRUD・所有者分離・同時登録・ページングを検証する。
テスト用URLは必須で、ローカルの名前が `_test` で終わる専用DBのみを許可する。
開発DBと同じDBへのフォールバックや全データの削除は行わない。

全Endpointが仕様通り動作し、Unit／Integration Test、typecheck、lint、buildがすべて成功した時点で完了とする。
