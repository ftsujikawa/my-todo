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

