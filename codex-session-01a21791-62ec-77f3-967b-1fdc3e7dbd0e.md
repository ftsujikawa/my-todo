# Codex conversation

## User

Generate a file named AGENTS.md that serves as a contributor guide for this repository.
Before writing, check whether AGENTS.md already exists in the current working directory. If it does, do not overwrite or modify it.
Your goal is to produce a clear, concise, and well-structured document with descriptive headings and actionable explanations for each section.
Follow the outline below, but adapt as needed — add sections if relevant, and omit those that do not apply to this project.

Document Requirements

- Title the document "Repository Guidelines".
- Use Markdown headings (#, ##, etc.) for structure.
- Keep the document concise. 200-400 words is optimal.
- Keep explanations short, direct, and specific to this repository.
- Provide examples where helpful (commands, directory paths, naming patterns).
- Maintain a professional, instructional tone.

Recommended Sections

Project Structure & Module Organization

- Outline the project structure, including where the source code, tests, and assets are located.

Build, Test, and Development Commands

- List key commands for building, testing, and running locally (e.g., npm test, make build).
- Briefly explain what each command does.

Coding Style & Naming Conventions

- Specify indentation rules, language-specific style preferences, and naming patterns.
- Include any formatting or linting tools used.

Testing Guidelines

- Identify testing frameworks and coverage requirements.
- State test naming conventions and how to run tests.

Commit & Pull Request Guidelines

- Summarize commit message conventions found in the project’s Git history.
- Outline pull request requirements (descriptions, linked issues, screenshots, etc.).

(Optional) Add other sections if relevant, such as Security & Configuration Tips, Architecture Overview, or Agent-Specific Instructions.

## User

Generate a file named AGENTS.md that serves as a contributor guide for this repository.
Before writing, check whether AGENTS.md already exists in the current working directory. If it does, do not overwrite or modify it.
Your goal is to produce a clear, concise, and well-structured document with descriptive headings and actionable explanations for each section.
Follow the outline below, but adapt as needed — add sections if relevant, and omit those that do not apply to this project.

Document Requirements

- Title the document "Repository Guidelines".
- Use Markdown headings (#, ##, etc.) for structure.
- Keep the document concise. 200-400 words is optimal.
- Keep explanations short, direct, and specific to this repository.
- Provide examples where helpful (commands, directory paths, naming patterns).
- Maintain a professional, instructional tone.

Recommended Sections

Project Structure & Module Organization

- Outline the project structure, including where the source code, tests, and assets are located.

Build, Test, and Development Commands

- List key commands for building, testing, and running locally (e.g., npm test, make build).
- Briefly explain what each command does.

Coding Style & Naming Conventions

- Specify indentation rules, language-specific style preferences, and naming patterns.
- Include any formatting or linting tools used.

Testing Guidelines

- Identify testing frameworks and coverage requirements.
- State test naming conventions and how to run tests.

Commit & Pull Request Guidelines

- Summarize commit message conventions found in the project’s Git history.
- Outline pull request requirements (descriptions, linked issues, screenshots, etc.).

(Optional) Add other sections if relevant, such as Security & Configuration Tips, Architecture Overview, or Agent-Specific Instructions.

## Assistant

I’ll check whether `AGENTS.md` already exists before proceeding.

## Activity

    $ if [ -e AGENTS.md ] || [ -L AGENTS.md ]; then printf 'AGENTS.md exists\n'; else printf 'AGENTS.md absent\n'; fi
    AGENTS.md exists
    ✓ • 0ms

## Assistant

`AGENTS.md` already exists in the current directory. As requested, I left it unchanged.

## User

docs/degign.mdとAGENTS.mdを読んでください。

## Assistant

`docs/degign.md` と `AGENTS.md` を読み、内容を確認します。

## Activity

    $ cat AGENTS.md docs/degign.md
    # AGENTS.md
    - TypeScriptのstrict設定を維持する
    - UseCaseからPrismaを直接呼び出さない
    - DBアクセスはRepository経由にする
    - Controllerにビジネスロジックを書かない
    - API入力はZodでValidationする
    - 認証情報やSecretをコードへ書かない
    - 他ユーザーのデータへアクセスできないことをテストする
    - 変更後はtypecheck、lint、test、buildを実行する
    - 検証に失敗した場合は、次の作業へ進む前に修正する
    - 要求されていない機能を追加しない
    
    ## 許可する
    - リポジトリ内のファイル参照
    - workspace内のファイル変更
    - npm、Prisma、テストコマンドの実行
    - 開発用DBへの接続
    
    ## 許可しない
    - 本番DBへの接続
    - 本番デプロイ
    - workspace外の書き換え
    - Secretの取得
    - 不要な外部サービスへの通信
    
    cat: docs/degign.md: No such file or directory
    ✗ (1) • 0ms

## Activity

    $ rg --files -g '*esign*' -g '*egign*' -g AGENTS.md -g 'docs/**'
    AGENTS.md
    docs/design.md
    ✓ • 0ms

## Activity

    $ cat docs/design.md
    # Task Management API
    
    ## Goal
    認証済みユーザーが、自分自身のTaskを安全にCRUDできるAPIを実装する。
    
    ## Non-goals
    - SNSログイン
    - 管理者画面
    - リアルタイム同期
    - フロントエンド
    - 本番デプロイ
    
    ## Tech Stack
    - Node.js
    - TypeScript
    - Fastify
    - Prisma
    - PostgreSQL
    - Zod
    - bcrypt
    - JWT
    - Vitest
    
    ## Functional Requirements
    - ユーザー登録
    - ログイン
    - JWT認証
    - Task CRUD
    - todo / done管理
    - ユーザーごとのTask分離
    
    ## Data Model
    User / Taskの型、制約、関連を記載する。
    
    ## API Contract
    Endpoint、Request、Response、Status Codeを記載する。
    
    ## Architecture
    Clean Architectureを基本とし、 UseCaseからDBを直接操作しない。
    
    ## Security Constraints
    - passwordを平文保存しない
    - SecretをCommitしない
    - 全入力をValidationする
    - 他ユーザーのTaskへアクセスさせない
    
    ## Done
    - 全Endpointが仕様通り動作する
    - Unit Testが成功する
    - Integration Testが成功する
    - typecheckが成功する
    - lintが成功する
    - buildが成功する
    ✓ • 0ms

## Assistant

`AGENTS.md` と `docs/design.md` を読みました。指定の `docs/degign.md` は存在せず、`docs/design.md` を確認しています。

- 目的：認証済みユーザーが自分のTaskを安全にCRUDできるAPI。
- 構成：TypeScript／Fastify／Prisma／PostgreSQL。DBアクセスはRepository経由とし、UseCaseからPrismaを直接呼び出さない。
- 安全性：Zodで入力検証し、パスワードの平文保存を禁止。他ユーザーのTaskへアクセスできないことをテストする。
- 変更後：typecheck、lint、test、buildを実行し、失敗時は修正してから進む。
- 未定義：Data ModelとAPI Contractは、具体的な仕様がまだ記載されていません。

ファイルの変更はしていません。

## User

docs/design.mdとAGENTS.mdを読んでください。

## Assistant

`docs/design.md` と `AGENTS.md` は、直前の作業で両方読み込み済みです。今後の作業は、記載された設計方針と制約に従います。

## User

- 作成・変更する主要ファイル - データベース変更 - 実装するUseCase - API Endpoint - 認証・認可の実装方針 - テスト方針 - 各段階の検証コマンド

## Assistant

リポジトリの現状を確認し、ご指定の項目で実装計画を整理します。

## Activity

    $ pwd; rg --files -g '!node_modules' -g '!package-lock.json' -g '!\.git'
    /home/ubuntu/src/nodojs/my-project
    AGENTS.md
    package.json
    docs/design.md
    ✓ • 0ms

## Activity

    $ cat package.json AGENTS.md docs/design.md; git status --short; git log -5 --oneline
    {
      "scripts": {
        "dev": "npm run dev",
        "build": "npm run build",
        "typecheck": "npm run typecheck",
        "lint": "npm run lint",
        "test": "npm run test",
        "prisma:generate": "npx prisma generate",
        "prisma:migrate": "npx prisma migrate dev"
      }
    }# AGENTS.md
    - TypeScriptのstrict設定を維持する
    - UseCaseからPrismaを直接呼び出さない
    - DBアクセスはRepository経由にする
    - Controllerにビジネスロジックを書かない
    - API入力はZodでValidationする
    - 認証情報やSecretをコードへ書かない
    - 他ユーザーのデータへアクセスできないことをテストする
    - 変更後はtypecheck、lint、test、buildを実行する
    - 検証に失敗した場合は、次の作業へ進む前に修正する
    - 要求されていない機能を追加しない
    
    ## 許可する
    - リポジトリ内のファイル参照
    - workspace内のファイル変更
    - npm、Prisma、テストコマンドの実行
    - 開発用DBへの接続
    
    ## 許可しない
    - 本番DBへの接続
    - 本番デプロイ
    - workspace外の書き換え
    - Secretの取得
    - 不要な外部サービスへの通信
    
    # Task Management API
    
    ## Goal
    認証済みユーザーが、自分自身のTaskを安全にCRUDできるAPIを実装する。
    
    ## Non-goals
    - SNSログイン
    - 管理者画面
    - リアルタイム同期
    - フロントエンド
    - 本番デプロイ
    
    ## Tech Stack
    - Node.js
    - TypeScript
    - Fastify
    - Prisma
    - PostgreSQL
    - Zod
    - bcrypt
    - JWT
    - Vitest
    
    ## Functional Requirements
    - ユーザー登録
    - ログイン
    - JWT認証
    - Task CRUD
    - todo / done管理
    - ユーザーごとのTask分離
    
    ## Data Model
    User / Taskの型、制約、関連を記載する。
    
    ## API Contract
    Endpoint、Request、Response、Status Codeを記載する。
    
    ## Architecture
    Clean Architectureを基本とし、 UseCaseからDBを直接操作しない。
    
    ## Security Constraints
    - passwordを平文保存しない
    - SecretをCommitしない
    - 全入力をValidationする
    - 他ユーザーのTaskへアクセスさせない
    
    ## Done
    - 全Endpointが仕様通り動作する
    - Unit Testが成功する
    - Integration Testが成功する
    - typecheckが成功する
    - lintが成功する
    - buildが成功する fatal: not a git repository (or any of the parent directories): .git
    fatal: not a git repository (or any of the parent directories): .git
    ✗ (128) • 0ms

## Plan

# 初期設定・認証APIの実装計画

## 1. 対象と主要ファイル

今回は初期設定、ユーザー登録、ログイン、JWT認証確認までを実装します。Task CRUDとTaskテーブルは対象外とし、`AGENTS.md` は変更しません。

現状は設計書と `package.json` のみで、各npmスクリプトは自身を再実行する定義になっています。まず実行可能な構成に修正します。

| 作成・変更対象 | 内容 |
|---|---|
| `package.json`・ロックファイル | 依存関係と開発・検証スクリプト |
| TypeScript・ESLint設定 | strict設定、Node.js向けビルド、lint |
| `src/` | Domain、UseCase、Repository、Controller、認証処理、起動処理 |
| `prisma/` | Userスキーマと初期マイグレーション |
| `tests/` | Unit Test、Integration Test |
| `.env.example`・`.gitignore` | 環境変数名とローカル設定の除外 |
| `docs/design.md` | 今回実装するデータモデル・API契約の具体化 |

環境変数の例には実際の認証情報を記載しません。

## 2. データベースとUseCase

PostgreSQLにUserテーブルを作成します。

- `id`：UUID、主キー。
- `email`：必須、一意。前後空白を除去し、小文字に正規化。
- `passwordHash`：必須。平文パスワードは保存しない。
- `createdAt`、`updatedAt`：日時。

実装するUseCaseは次の3つです。

- `RegisterUser`：メール重複確認、パスワードのハッシュ化、ユーザー作成、JWT発行。
- `LoginUser`：認証情報の照合、JWT発行。
- `GetCurrentUser`：認証されたユーザー自身の公開情報取得。

UseCaseはRepositoryとパスワード・トークン操作のインターフェースに依存します。PrismaはRepository実装内だけで使用し、Controllerは入力検証・UseCase呼び出し・HTTP応答変換を担当します。

メールの同時登録はDBの一意制約でも防ぎ、競合時も409を返します。

## 3. API・認証・認可

| Endpoint | 入力 | 成功時 |
|---|---|---|
| `POST /auth/register` | `email`、`password` | 201：ユーザー公開情報とJWT |
| `POST /auth/login` | `email`、`password` | 200：ユーザー公開情報とJWT |
| `GET /auth/me` | Bearer JWT | 200：ユーザー公開情報 |

公開情報は `id`、`email`、`createdAt`、`updatedAt` とし、パスワード関連情報は返しません。JWT応答には `accessToken`、`tokenType: "Bearer"`、`expiresIn: 3600` を含めます。

- Zodで入力を検証。メールは有効な形式かつ254文字以内、パスワードは8文字以上・UTF-8で72バイト以内。パスワードは正規化しません。
- bcryptのコストは12。JWTはHS256、有効期限1時間、`sub` にユーザーIDを格納します。
- JWT秘密鍵は環境変数から取得し、未設定・不正な設定なら起動を失敗させます。
- 入力不正は400、メール重複は409、認証失敗・期限切れ・不正トークン・削除済みユーザーは401。
- ログイン失敗はメールの存在によらず同じ応答にします。
- `/auth/me` はJWTのユーザーIDだけを使用し、任意ユーザーを指定する入力は受け付けません。
- パスワード、Authorizationヘッダー、トークンをログに出しません。

リフレッシュトークン、ログアウト、メール認証、パスワード再設定は今回含めません。

## 4. テスト方針

Vitestを使用し、Unit TestではRepository等を差し替え、Integration TestではFastifyの `inject` と専用PostgreSQLテストDBを使用します。

- 登録成功、正規化後のメール重複、同時登録の競合、入力境界値。
- ログイン成功、パスワード不一致、存在しないメール。
- JWTなし、改ざん、期限切れ、削除済みユーザー。
- ユーザーA・Bのトークンがそれぞれ自身の情報だけを返すこと。
- 応答にハッシュが含まれず、DBに平文パスワードが保存されないこと。
- 設定不足時に起動が失敗すること。

テストは開発用DBと分離し、専用の `TEST_DATABASE_URL` を必須にします。通常のDB接続設定へフォールバックせず、テスト自身が作成したデータだけを後片付けします。

## 5. 段階と検証コマンド

各段階で以下の4コマンドを実行し、失敗した場合は修正するまで次段階へ進みません。

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

| 段階 | 作業と追加検証 |
|---|---|
| 1. 基盤 | 依存関係、実行スクリプト、設定検証、アプリ生成と起動の分離。基盤テストを実装 |
| 2. 永続化 | `npx prisma validate`、`npm run prisma:generate`、開発DBで `npm run prisma:migrate -- --name init_users`。Repositoryテストを追加 |
| 3. 登録・ログイン | UseCaseとAPIを実装し、正常系・異常系テストを追加 |
| 4. 認証確認 | JWT検証とユーザー分離テストを追加。仕様書を更新し、全検証を実行 |

`npm test` はUnit TestとIntegration Testの両方を実行する定義にします。テストDBには、専用接続設定を使うスクリプトで `prisma migrate deploy` を適用します。

開発起動は `npm run dev`、ビルド後の起動は `npm start` とします。既存データの移行、本番DBへの接続、本番デプロイは行いません。

## User

・Prisma Schemaの作成
・Domain EntityとRepository Interfaceの作成
・認証UseCaseの実装
・Task CRUD UseCaseの実装
・Controller／Routeの実装
・Zodによる入力検証
・Unit Test／Integration Testの作成

## Assistant

Task CRUDを含む全体実装へ計画を広げます。Taskは先ほど選択いただいたタイトルと状態を基本にし、API仕様を確認します。

## Plan

# 認証・Task CRUD API実装計画

## 1. 実装範囲と主要ファイル

初期設定から認証、Task CRUD、入力検証、Unit／Integration Testまで実装します。`AGENTS.md` は変更しません。

| 対象 | 作成・変更内容 |
|---|---|
| `package.json`・ロックファイル | 依存関係、再帰しているnpmスクリプトの修正 |
| TypeScript・ESLint設定 | strict、ビルド、lint設定 |
| `prisma/schema.prisma`・マイグレーション | User／Taskモデル |
| `src/domain/` | EntityとRepository Interface |
| `src/application/` | 認証・Task UseCase、ハッシュ・トークン操作のInterface |
| `src/infrastructure/` | Prisma Repository、bcrypt、JWT実装 |
| `src/presentation/` | Controller、Route、Zodスキーマ、認証フック |
| アプリ生成・起動処理 | DI、環境変数検証、終了時のDB切断 |
| `tests/` | Unit／Integration Test |
| 環境変数サンプル・設計書 | 起動方法、API契約、DB設定の説明 |

依存方向はController → UseCase → Domain／Interfaceとし、PrismaはRepository実装だけで使用します。

## 2. Prisma Schema・Entity・Repository

### データモデル

| Entity | フィールド・制約 |
|---|---|
| User | UUIDの`id`、一意な`email`、`passwordHash`、`createdAt`、`updatedAt` |
| Task | UUIDの`id`、`title`、`status`、`userId`、`createdAt`、`updatedAt` |

- `status` は `todo`／`done` のenum、初期値は `todo`。
- TaskはUserへの必須外部キーを持ち、ユーザー削除時は関連Taskも削除します。ユーザー削除APIは追加しません。
- Task一覧用に `userId`、`createdAt`、`id` の複合インデックスを作成します。
- Domain EntityはPrisma生成型に依存させません。
- User Repositoryはメール・IDによる取得と作成を提供します。
- Task Repositoryは作成、所有者付き取得・一覧・更新・削除を提供します。更新・削除のDB条件にも必ず `userId` を含めます。
- 一覧のデータと総件数は同じ所有者条件で取得し、同一トランザクション内で整合させます。

## 3. UseCase・API・認証認可

### 実装するUseCase

- 認証：`RegisterUser`、`LoginUser`、`GetCurrentUser`。
- Task：`CreateTask`、`ListTasks`、`GetTask`、`UpdateTask`、`DeleteTask`。

Controllerは検証済み入力と認証ユーザーIDを渡し、UseCaseの結果・エラーをHTTP応答へ変換します。

### API契約

| Endpoint | 入力 | 成功応答 |
|---|---|---|
| `POST /auth/register` | email、password | 201：user、accessToken、tokenType、expiresIn |
| `POST /auth/login` | email、password | 200：登録と同形式 |
| `GET /auth/me` | Bearer JWT | 200：user |
| `POST /tasks` | title | 201：Task |
| `GET /tasks` | page、limit | 200：items、page、limit、total |
| `GET /tasks/:id` | UUID | 200：Task |
| `PATCH /tasks/:id` | titleまたはstatus | 200：更新後のTask |
| `DELETE /tasks/:id` | UUID | 204：本文なし |

- 一覧は `page=1`、`limit=20` を既定とし、limitの上限は100。作成日時降順、同日時ならID降順にします。範囲外ページは空配列を返します。
- Task応答は `id`、`title`、`status`、`createdAt`、`updatedAt`。日時はISO 8601形式です。
- ユーザー公開情報は `id`、`email`、`createdAt`、`updatedAt`。ハッシュは返しません。

### 入力検証・セキュリティ

- Zodでbody、params、queryを検証し、未知の入力項目は拒否します。
- emailは前後空白除去・小文字化後に形式と254文字以内を検証します。
- passwordは8文字以上、UTF-8で72バイト以内。空白除去等の変換はしません。
- titleは前後空白除去後1〜200文字。更新はtitle／statusの少なくとも一方を必須にします。
- page／limitは正の整数のみ許可します。
- bcryptのコストは12。JWTはHS256、有効期限1時間、`sub` にUser IDを設定します。
- JWT秘密鍵は環境変数から読み込み、未設定・不正な設定では起動を失敗させます。
- Task操作の所有者はJWTから決定し、クライアント指定のユーザーIDは使用しません。
- 不正入力400、認証失敗401、Task不存在・他人のTask404、メール重複409とします。
- ログイン失敗はメールの存在によらず同じ応答。想定外エラーは500とし、内部情報を返しません。
- ログにはpassword、Authorization、トークンを出しません。

## 4. Unit Test・Integration Test

Vitestを使用します。Unit TestはRepository等を差し替え、Integration TestはFastify `inject` と専用PostgreSQLテストDBを使用します。

- 認証：登録・ログイン成功、メール正規化、重複・同時登録、パスワード不一致、入力境界値。
- JWT：未指定、改ざん、期限切れ、削除済みユーザー。
- Task：CRUD成功、初期状態、部分更新、空更新、不正UUID・status・title。
- 認可：ユーザーAがBのTaskを取得・更新・削除できず、一覧にも含まれないこと。拒否後もBのデータが変化しないこと。
- ページング：既定値、上限、不正値、総件数、並び順、範囲外ページ、他ユーザーの件数が混入しないこと。
- 保存・応答：平文パスワードを保存せず、ハッシュを応答に含めないこと。

`TEST_DATABASE_URL` は必須とし、通常のDB設定へフォールバックしません。テストDBは開発DBと分離し、テストで作成したデータだけを後片付けします。

## 5. 実装段階と検証コマンド

各段階で以下をすべて実行し、失敗した場合は修正してから次へ進みます。

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

| 段階 | 実装・追加検証 |
|---|---|
| 1. 基盤 | 実行スクリプト、strict設定、環境変数検証、アプリ生成・起動分離、基盤テスト |
| 2. 永続化 | Schema、Entity、Repository Interface／実装、Repository Integration Test |
| 3. 認証 | 認証UseCase、Controller／Route、Zod、JWT、認証テスト |
| 4. Task | CRUD UseCase、Controller／Route、Zod、ページング、所有者分離テスト |
| 5. 仕上げ | API契約・起動手順を更新し、全検証を実行 |

DB段階では追加で実行します。

```bash
npx prisma validate
npm run prisma:generate
npm run prisma:migrate -- --name init_users_tasks
```

マイグレーションは開発DBだけに適用します。テストDBには専用接続設定を使うスクリプトで `prisma migrate deploy` を実行します。`npm test` はUnit／Integration Testの両方を実行します。

前提としてTaskの説明・期限、検索、リフレッシュトークン、ログアウト、メール認証、本番デプロイは含めません。

## User

npm install fastify @fastify/jwt @fastify/rate-limit @prisma/client zod bcrypt

## Assistant

実装時の依存関係インストール手順に追加します。

```bash
npm install fastify @fastify/jwt @fastify/rate-limit @prisma/client zod bcrypt
```

現在はPlanモードのため、コマンドは実行していません。`@fastify/rate-limit` の導入に伴う制限値・適用範囲は、まだ計画に含めていません。
