# Task Manager フロントエンド

既存のルートディレクトリのFastify APIに接続するReactアプリです。

## 起動

開発用DBとAPIの環境設定を準備したうえで、リポジトリのルートで `npm run dev` を実行します。APIの既定ポートは3000です。別のターミナルで以下を実行します。

```sh
cd web
npm run dev
```

http://localhost:8000 にアクセスします。VPSで実行する場合は手元から `ssh -L 8000:127.0.0.1:8000 ubuntu@<VPSのホスト>` で転送してください。

Viteが `/api` を `http://127.0.0.1:3000` へ転送します。APIのポートを変更した場合は `vite.config.ts` の転送先も変更してください。別のAPIを使用する構成では `VITE_API_BASE_URL` を指定できます（公開される設定のためSecretは含めないでください）。

ログイン画面からアカウントの登録もできます。JWTはメモリのみで保持し、再読み込みするとログアウトします。未認証の `/tasks` は `/login` へ移動します。ログアウト・認証切れでQueryキャッシュを消去します。Taskの追加、タイトル編集、完了状態の更新、確認後の削除、20件ごとのページ送りに対応します。

## 検証

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

`dist` がビルド成果物です。開発時のAPI転送はVite開発サーバー用です。静的ファイルの配信時は `/api` の転送とSPAのフォールバックを配信サーバー側で設定してください。

## 画面から実APIまでのフロー検証

```sh
npm run test:flows
```

`tests/app-api.test.tsx` は、Reactの画面操作からAPIクライアント、実際のFastifyルーティング、Zod検証、JWT認証、UseCase、Repositoryまでを通す結合テストです。fetchの転送先をFastifyの `inject` に置き換え、レスポンスは実APIが生成します。Repositoryにはテストごとに初期化するメモリ実装を使用し、外部通信やDB接続は行いません。パスワードは実際のbcryptで検証します。

登録からTaskの作成・編集・完了切り替え・削除、ログイン失敗後の再試行、重複登録、ユーザー間の表示分離と直接アクセス拒否、認証解除、21件のページ送りと削除後の戻り、再マウント後の再ログインを検証します。

このテストはjsdomで実行します。実ブラウザ、HTTPソケット、Viteのプロキシ、Prisma/PostgreSQLを含むE2E検証は対象外です。DBとの連携はルート側の `npm run test:integration` で別途検証します。

## Playwrightで実ブラウザのE2Eを実行

リポジトリルートから次を実行します。

```sh
npm --prefix web run typecheck:e2e
npm --prefix web run test:e2e
```

Chromiumが未導入の場合は、`web` 内で `npx playwright install --with-deps chromium` を実行してください。

Playwrightが専用API（127.0.0.1:3101）とVite（127.0.0.1:8101）を自動で起動し、Chromiumで10シナリオを実行します。両ポートは空けてください。既存サーバーは再利用しません。JWT鍵とアカウントはテスト用に生成し、APIのRepositoryはメモリ実装なのでDB・`.env`は不要です。通常の開発APIや本番DBへは接続しません。

認証・ログイン失敗後の再試行・ユーザー間のアクセス拒否・Task CRUD・Escapeキャンセル・再読み込み後の再認証・ページ送りを、ブラウザと実HTTP/APIで検証します。Loading・500エラー・401の再現にはPlaywrightの通信制御を使用します。Prisma/PostgreSQLの永続化はこのE2Eの対象外です。

失敗時のスクリーンショットとトレースは `web/test-results/` に出力します。`npm --prefix web run test:e2e -- --list` で検出されるシナリオを確認できます。
