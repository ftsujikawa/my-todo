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
