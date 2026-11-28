#バックエンドとの境界を作ります。
- api/client.tsでは、
・Base URL
・JSON変換
・Authorization Header
・HTTPエラー処理
 を一元管理します。

- Task用コンポーネントから直接fetch()を呼ばせません。

- 必要なAPIは、
 register()
 login()
 getTasks()
 getTask()
 createTask()
 updateTask()
 deleteTask()
 です。

