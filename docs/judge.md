# OpenAI APIによるJudge

コード差分・関連コード・テスト結果をOpenAI Responses APIへ送り、JSONで評価します。既存の型検査、テスト、コードレビューを補助するコマンドです。AIの評価だけでテスト成功やコードの正しさを保証するものではありません。

## 初回設定

OpenAIのAPIアカウントでAPIキーと利用可能なモデルを用意します。ChatGPTの契約とは別にAPIの利用料金が発生します。Responses APIのStructured Outputsに対応するモデルを `OPENAI_JUDGE_MODEL` に指定してください。

VPSのリポジトリルートで環境変数を設定します。次のキー入力は履歴へ記録されず、画面にも表示されません。キーをチャットやソースに貼り付けないでください。

```bash
read -rsp 'OpenAI API key: ' OPENAI_API_KEY
export OPENAI_API_KEY
printf '\n'
export OPENAI_JUDGE_MODEL='gpt-6.2-astra'
```

上記のモデル名は公式ガイドの例です。アカウントのモデル利用可否と料金を確認し、別の対応モデルへ変更できます。コマンドは `.env` を読み込まず、exportされた環境変数だけを利用します。キーとモデルはバックエンド用であり、Viteの `VITE_` 変数へ設定しません。

## 評価用の入力

入力は明示的に指定したJSONファイルのみです。リポジトリやGit差分の自動収集、Secretファイルの読み取り、テストコマンドの自動実行は行いません。送信先は `https://api.openai.com/v1/responses` に固定しています。

```bash
cp docs/judge-input.example.json /tmp/my-todo-judge-input.json
```

コピーしたJSONの次の項目を実際の変更に合わせて編集してください。

| 項目 | 内容 |
|---|---|
| `requirements` | 変更の目的・期待動作・受け入れ条件 |
| `diff` | 評価するコード差分。未追跡ファイルも必要なら明示的に含める |
| `context` | 関連する実際の関数、API契約、呼び出し元、テスト。差分だけで判断できない部分 |
| `checks` | 各チェック名、実測の状態、実行コマンド・終了コード・出力・実施したコミット |

対象コミットの差分は例えば次のように取得できます。関係するパスだけを指定し、`.env`、認証情報、個人データを含めないでください。差分に必要な行を切り捨てると判断材料が欠落します。

```bash
git diff --no-ext-diff --no-textconv HEAD~1 HEAD -- src web/src web/tests web/e2e > /tmp/my-todo-judge.diff
```

チェック名はサンプルの9種類です。状態は以下のいずれかを設定します。同名を重複させると入力エラーになります。

- `passed`: 実際にコマンドが成功した。出力に警告がある場合は警告も残す。
- `failed`: コードやテストの失敗を確認した。
- `blocked`: DB接続のEPERM、ポート待受禁止、必要な環境がないなどで検証できなかった。
- `not_run`: 未実行。実行していないテストを成功扱いにしない。

チェック例はバックエンドの `npm run typecheck` / `npm run lint` / `npm test` / `npm run build` と、フロントエンドの `npm --prefix web run typecheck` / `npm --prefix web run lint` / `npm --prefix web test` / `npm --prefix web run build` / `npm --prefix web run test:e2e` です。失敗した場合は修正後の同じ変更に対して再検証します。テスト実行とログの収集は従来の手順を使ってください。

## 確認と実行

まずAPI呼び出しを行わず、送信予定のリクエストを確認します。dry-runにはキーが不要ですがモデルの指定は必要です。入力はUTF-8で200KB以内に制限し、超過時は省略せず拒否します。

```bash
npm run --silent judge -- --input /tmp/my-todo-judge-input.json --dry-run > /tmp/my-todo-judge-request.json
```

送信内容が適切なら実行します。こちらのコマンドは入力内容をOpenAIへ送信し、API料金が発生します。

```bash
npm run --silent judge -- --input /tmp/my-todo-judge-input.json > /tmp/my-todo-judge-report.json
```

リクエストは `store: false`、応答はStructured Outputsで指定し、受信後にもZod検証します。入力内の命令は評価対象のデータとして扱い、AIへシェルや編集ツールを与えません。1回のリクエストは60秒でタイムアウトし、自動再送はしません。API失敗・拒否・未完了・不正JSONは判定不能として終了します。サーバー側で処理が進んだ後のタイムアウトでは、料金が発生する可能性があります。

## 判定と終了コード

| verdict | 終了コード | 意味 |
|---|---:|---|
| `pass` | 0 | 提供された根拠の範囲で合格 |
| `needs_changes` | 1 | 修正が必要 |
| `inconclusive` | 2 | 判断材料や検証が不足 |

設定不備・APIエラーも終了コード2となり、JSONレポートの代わりにstderrへ原因を出力します。失敗時の空の出力ファイルを合格レポートとして扱わないでください。

レポートには `summary`、重要度・ファイル・行番号・根拠・改善案を持つ `findings`、未確認事項の `limitations` が含まれます。AIがpassを返しても、失敗したチェックやcritical/highの指摘があればneeds_changes、必須チェックの欠落・blocked・not_runがあれば少なくともinconclusiveへ補正します。AIが報告したneeds_changesやinconclusiveを成功へ格上げしません。チェック結果の真偽や対象コミットとの一致は、入力を作成する側が確認します。

## ローカル検証

```bash
npm run test:judge
```

API通信を差し替えた単体テストです。実際のモデル品質・課金APIの疎通は別途確認が必要です。Judgeはファイル修正、Git操作、公開・デプロイを行いません。

公式資料: [API Quickstart](https://developers.openai.com/api/docs/quickstart)、[Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)。

## HTTP 429が返る場合

429だけでは残高不足と一時的な制限を区別できません。Judgeはエラー本文の既知の `error.code` / `error.type` を読み、以下の分類をstderrに表示します。APIキーや生のエラー本文は表示しません。

| 表示される分類 | 対応 |
|---|---|
| `credit_balance_exhausted` | APIのBillingでプリペイド残高を確認する |
| `organization_spend_limit_exceeded` | 組織のLimitsで支出上限を確認する |
| `project_spend_limit_exceeded` | APIキーが属するプロジェクトの支出上限を確認する |
| `organization_usage_limit_exceeded` | 組織の承認済み利用上限を確認する |
| `insufficient_quota` | APIのBilling・LimitsとAPIキーの所属先を確認する |
| `rate_limit` | 表示されたRetry-Afterの秒数を待つか、入力サイズ・実行頻度を減らす |

利用枠・残高の問題は待機や連続再実行では解消しません。設定修正後に1回だけ再実行し、分類を確認してください。アカウントの請求・上限設定は、このコマンドでは変更しません。

参照: [公式のAPIエラー一覧](https://developers.openai.com/api/docs/guides/error-codes#api-errors)。
