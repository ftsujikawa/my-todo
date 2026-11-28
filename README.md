# Task Management API

認証済みユーザーが自分のTaskを管理するAPIです。仕様は [docs/design.md](docs/design.md) を参照してください。

## 開発環境の準備

Node.js 24以上、npm、ローカルPostgreSQLを使用します。本番DBには接続しないでください。

依存関係の更新は通信可能な環境で実行します。Prisma CLI・Client・アダプターは7.10.1に揃えています。
lockfileに従って `npm ci` でインストールします。依存関係を変更する場合は `npm install` でlockfileも更新してください。

```bash
npm ci
cp .env.example .env
```

`.env` に以下を設定します。認証情報や秘密鍵は共有・Commitしないでください。

| 変数 | 内容 |
| --- | --- |
| `DATABASE_URL` | ローカル開発用PostgreSQLの接続URL |
| `TEST_DATABASE_URL` | 開発DBとは別のローカルDB。DB名は `tasks_test` など `_test` で終わる名前 |
| `JWT_SECRET` | 暗号学的乱数で生成した32文字以上の秘密鍵 |
| `PORT` | 既定3000 |
| `HOST` | 既定127.0.0.1 |

ローカルPostgreSQLに開発DBとテストDBを用意してから実行します。

```bash
npm run prisma:validate
npm run prisma:generate
npm run prisma:migrate
npm run test:db:migrate
npm run dev
```

`prisma:migrate` は開発DBだけに適用します。既存の初期マイグレーションでUser／Taskテーブルを作成します。
`test:db:migrate` は接続先を検証してから、テストDBだけに `prisma migrate deploy` を実行します。

## 検証

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm test` は実DB統合テストも含みます。TEST_DATABASE_URL未設定やDB未準備は失敗として扱い、黙ってスキップしません。
DBなしで確認する場合は `npm run test:unit`、実DBテストのみなら `npm run test:integration` を使用します。
テストはランダムな識別子付きで作成したユーザーと、そのユーザーに属するTaskだけを後片付けします。

ビルド後は `npm start` で起動します。Prisma Clientは `src/generated/prisma/` に生成し、Git管理しません。
生成したTypeScriptはビルド時に `dist/` に含まれます。

## 構成

- `src/domain/`：Entity、Repository Interface、アプリケーションエラー。
- `src/application/`：認証とTask CRUDのUseCase、暗号処理のInterface。
- `src/infrastructure/`：Prisma Repository、PostgreSQL接続、bcrypt。
- `src/presentation/`：Controller、Route、Zod入力検証、JWT認証フック。
- `prisma/`：Schemaと開発用マイグレーション。
- `tests/unit/`・`tests/http/`・`tests/integration/`：Unit、HTTP、実DBテスト。

`POST /auth/login` は同一IPあたり1分間に5回までです。成功・失敗の両方を数え、超過時は429とRetry-Afterを返します。
制限はプロセス内メモリで保持します。プロキシヘッダーは信頼せず、接続元IPを使用します。

## AI Judge

コード差分と検証結果をOpenAI APIで評価できます。設定・入力形式・実行方法は [Judgeの手順](docs/judge.md) を参照してください。`npm run judge -- --help` で引数を確認できます。
