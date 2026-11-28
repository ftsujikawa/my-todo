---
name: api-contract-check
description: my-todoのフロントエンドとバックエンドのAPI契約を照合し、依頼に応じて不整合を修正して実APIとの契約テストを追加する。Request・Response型、HTTPステータス、Validation、認証、エラー処理の確認に使用する。
---

# API契約の確認と修正

このリポジトリのReactフロントエンドとFastifyバックエンドの契約を確認する。確認だけの依頼では変更せず、実害のある不整合と任意の改善を区別して報告する。修正の依頼では対象の契約に必要な変更とテストまで実施する。

## 対象の確認

作業ディレクトリから上位・対象配下のAGENTS.mdとpackage.jsonを読み、現在の構成を確認する。このSkill内の説明より実際のソースを優先する。既存の未コミット変更を保持する。

主な参照先（リポジトリルートからの相対パス）:

- `web/src/api/client.ts`: 通信境界、入力・レスポンスのZodスキーマ、公開型。
- `web/src/App.tsx`: セッション保持、401時の認証解除とキャッシュ消去。
- `web/src/pages/`、`web/src/components/`: 実際の呼び出しとエラー表示。
- `web/vite.config.ts`: Base URLと `/api` の転送・書き換え。
- `src/presentation/routes.ts`、`schemas.ts`、`controllers.ts`: HTTPメソッド、パス、入力条件、成功ステータス。
- `src/application/auth.ts`、`tasks.ts`、`src/domain/entities.ts`: レスポンスの生成、公開フィールド、所有者制御。
- `src/app.ts`: JWT設定、エラー本文とステータスの対応。

必要なAPIは `register`、`login`、`getTasks`、`getTask`、`createTask`、`updateTask`、`deleteTask`。画面で未使用のメソッドも確認対象に含める。

## 契約の照合

各メソッドについて「HTTPメソッド・パス・Request・Response・成功HTTPステータス」を並べて照合する。次を重点的に確認する。

- 入力のtrim・メールアドレスの正規化、文字数とUTF-8バイト数の違い、更新フィールドの任意性、未知フィールドの扱い。
- 日時はバックエンド内部のDateと、JSONで受信するISO文字列を区別する。DBの内部型をそのままフロントへ流用しない。
- 一覧の `items/page/limit/total`、ページ番号と件数の上限、空一覧、最終ページ。
- 認証レスポンスの `accessToken/tokenType/expiresIn/user` と公開ユーザーフィールド。
- Bearerヘッダー、JWTのメモリ保持、401時の認証解除、別ユーザーのTaskが404になること。
- エラー本文とフロントの表示方針。HTTPステータスによる表示が十分なら、error.code対応を追加しない。
- Base URLとプロキシ書き換え。別オリジン通信や本番の転送設定は、ソース確認だけで動作確認済みとしない。

現在の成功ステータスは登録・Task作成が201、ログイン・一覧・単体取得・更新が200、削除が204。仕様変更があればバックエンドと呼び出し側を照合して更新する。

## 修正時の方針

- 通信とHTTPエラー処理は `web/src/api/client.ts` に集約する。
- 成功レスポンスはZodで検証し、公開型はスキーマから推論する。`as Promise<T>` だけで契約を保証しない。
- 各メソッドの成功HTTPステータスを照合する。204は本文のJSON解析を行わない。
- JSON解析失敗とスキーマ違反は、内部の本文や検証詳細を表示せず、画面用の応答形式エラーに変換する。通信失敗・HTTPエラーとは区別する。
- レスポンスの追加フィールドは互換性を考慮して許容し、必要なフィールドと値を検証する。
- 空更新は値の有無で判定する。`Object.keys` の件数だけでは `{ title: undefined }` が通過し、JSONでは `{}` になる。両フィールドがundefinedならfetch前に拒否し、一方が有効なら送信できるようにする。
- 厳格な検証の追加で既存モックが失敗した場合、UUID・日時・必須フィールド・HTTPステータスを実際の契約に合わせる。モックに合わせて検証を緩めない。
- UUIDやページ番号のクライアント側入力検証は、依頼範囲と既存のサーバー検証を踏まえて判断し、無関係な機能を追加しない。

## 契約テスト

既存の `web/tests/api-client.test.ts` と `web/tests/app-api.test.tsx` を確認し、重複を避けて不足を追加する。

1. 全7メソッドを実際のAPIクライアント経由で実行し、入出力・成功ステータス・204の戻り値を検証する。
2. `buildApp` と `tests/helpers/memory.ts` を用い、fetchの転送先をFastifyのinjectへ置き換える。HTTPハンドラ・Zod・JWT・UseCaseは実物を通し、レスポンスを捏造しない。テストごとにRepositoryとアプリを初期化し、終了時に閉じる。
3. 他ユーザーのTaskの取得・更新・削除が拒否され、一覧へ混入せず、元データが保持されることを検証する。
4. 不正な成功レスポンス、ネストされた不正データ、JSON解析失敗、成功ステータスの不一致、204の扱い、空更新でfetchされないことを検証する。
5. 実際に異なる認証・日時・状態・ページングの境界を選ぶ。単なる実装の写しや固定のテスト本数を目標にしない。

この構成はメモリRepositoryによる結合テストであり、実ブラウザ・HTTPソケット・プロキシ・Prisma/PostgreSQLを通すE2Eではない。実施していない検証を成功扱いしない。テスト用のJWT鍵とパスワードは実行時に生成し、Secretや本番DBへアクセスしない。

## 検証と報告

変更後はwebの `typecheck`、`lint`、`test`、`build` を実行する。失敗した検証を修正してから次へ進む。typecheckとbuildは同じTypeScriptの生成情報を更新するため並列実行しない。

```sh
npm --prefix web run typecheck
npm --prefix web run lint
npm --prefix web run test
npm --prefix web run build
```

webのtsconfigはテストファイルを含まないため、テスト変更時は対象ファイルにもstrictで型検査を行う。現行のTypeScript 6ではwebを作業ディレクトリとして次を利用できる。バージョン変更時はCLIオプションを確認する。

```sh
node_modules/.bin/tsc --ignoreConfig --noEmit --strict --skipLibCheck --esModuleInterop --module ESNext --moduleResolution Bundler --target ES2023 --lib ES2023,DOM --jsx react-jsx --types vite/client tests/api-client.test.ts tests/app-api.test.tsx tests/app.test.tsx tests/login-page.test.tsx
```

バックエンドを変更した場合はルート側の指定チェックも実行する。DBテストは許可されたテスト・開発DBだけを使用する。カバレッジの依頼がある場合だけ対象を計測し、実測値を報告する。

報告には契約の差分、変更ファイル、テスト結果、残った制限を含める。lintの終了成功と警告なしを混同しない。インストールやネットワークが失敗した場合は原因を示し、未実施の項目を明記する。コミット・プッシュ・公開は依頼がある場合に限る。
