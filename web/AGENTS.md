#以下の状態を定義します。

・未認証
・ログイン処理中
・認証失敗
・Task読み込み中
・Taskが0件
・Task一覧表示
・Task作成中
・Task更新中
・APIエラー
・Loading/Empty/Error/Success

#以下のルールを追加します。

- Pageは画面構成を担当する
- Componentは表示を担当する
- API通信をComponentへ直接書かない
- Server StateはTanStack Queryへ集約する
- E2Eテストを強化する

#認証状態を実装する
- ログインすると、バックエンドからJWTが返ります。
- このハンズオンでは構成を単純化するため、JWTはブラウザの永続ストレージへ保存せず、フロントエンドのメモリ上で保持します。
- そのためブラウザを再読み込みした場合は、再ログインする仕様とします。
- 本番システムでは、XSSによるToken窃取リスクなどを踏まえ、HttpOnly・Secure・SameSite属性を持つCookieなど、バックエンドを含めた認証方式を別途設計する必要があります。
- APIクライアントは認証後、 Authorization: Bearer <token> を付与します。
- 未認証状態で/tasksへアクセスした場合は/loginへ遷移させます。

#フロントエンドとバックエンドの契約を確認
・Request型
・Response型
・HTTP Status
・Validation条件
・認証方式
・エラー形式

#異常系の確認
以下の異常状態を再現する。
・API Serverを一時停止する
・401を返す
・Validation Errorを発生させる
・レスポンスを遅延させる
・存在しないTaskへアクセスする といった状況を再現します。 

そのとき、
・Loadingが終了するか
・エラーがユーザーへ伝わるか
・再試行できるか
・不正なデータが画面に残らないか
・UIが操作不能にならないか
を確認します。

以下を確認してください。
 - Backendのtypecheck / lint / test / build
 - Frontendのtypecheck / lint / test / build
 - Playwright E2E - 認証・認可 
 - Task CRUD 
 - Loading / Empty / Error状態 
 - ブラウザでの主要ユーザーフロー