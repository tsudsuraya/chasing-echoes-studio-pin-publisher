# Pinterest Sandbox 投稿補助（第1段階）

Pinterest API v5 の正規 OAuth 2.0 Authorization Code フローを使い、開発者本人が Sandbox のボード取得と固定画像 Pin 1件の作成を手動確認するためのローカルアプリです。本番投稿、Etsy 連携、自動生成、予約、複数ユーザー機能は含みません。

## 安全性と動作範囲

- Pinterest API 呼び出し先は `https://api-sandbox.pinterest.com/v5` 固定です。
- `PINTEREST_ENVIRONMENT=production` では起動を拒否します。
- Client Secret、アクセストークン、リフレッシュトークンはブラウザへ送りません。
- トークンはサーバープロセスのメモリ内セッションだけに保存します。アプリ再起動後は再認証が必要です。
- ブラウザには、ランダムなセッション ID を HMAC 署名した `HttpOnly; SameSite=Lax` Cookie のみを保存します。
- OAuth の `state` は暗号学的乱数で生成し、有効時間10分、一定時間比較で照合します。
- 同一内容はサーバー側でも同時送信を拒否し、投稿済み内容の再送には画面確認が必要です。
- Sandbox のグループボード（`collaborator_count > 0`）は選択・投稿できません。

## 必要環境

- Windows
- Node.js 20 以上（外部 npm パッケージは不要）
- Pinterest Business アカウント
- Trial access が承認済みの Pinterest 開発者アプリ

## Pinterest 開発者画面での設定

1. Pinterest の [My apps](https://developers.pinterest.com/apps/) で Business アカウントからアプリを作成し、Trial access を申請します。
2. 承認後、アプリの **Manage → Configure → Redirect URIs** に `http://localhost:3000/oauth/callback` を追加します。
3. Redirect URI は `.env` の `PINTEREST_REDIRECT_URI` と文字単位で完全一致させます。別 URI への二次リダイレクトは設定しません。
4. App ID と App Secret を本人が取得します。パスワード、二段階認証コード、App Secret を第三者や AI に渡さないでください。

使用 scope は `boards:read,boards:write,pins:read,pins:write` です。

## ローカル設定と起動

PowerShell でこのフォルダーへ移動し、`.env.example` を `.env` へコピーします。

```powershell
Copy-Item .env.example .env
```

`.env` を本人が編集します。

```env
PINTEREST_APP_ID=本人が取得したApp ID
PINTEREST_APP_SECRET=本人が取得したApp Secret
PINTEREST_REDIRECT_URI=http://localhost:3000/oauth/callback
PINTEREST_ENVIRONMENT=sandbox
SESSION_SECRET=32文字以上のランダムな秘密値
PORT=3000
```

`SESSION_SECRET` の生成例（出力は `.env` だけへ貼り付け、録画・共有・コミットしないでください）：

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

起動します。

```powershell
npm.cmd start
```

ブラウザで `http://localhost:3000` を開きます。必要変数が不足する場合、起動ログには不足した変数名だけが表示され、値は表示されません。

## 手動テスト

1. 画面上部が **SANDBOX**、本番無効と表示されることを確認します。
2. 「Pinterestに接続」を押します。
3. Pinterest 公式画面で本人がログインし、表示 scope を確認して許可します（ログイン、2段階認証、CAPTCHA、許可は自動化しません）。
4. ローカル画面へ戻り「接続済み」を確認します。
5. 「ボード一覧を取得」を押し、名前、ID、公開状態を確認します。
6. グループ表示のない本人所有ボードを選びます。
7. 固定画像、タイトル、説明文、任意リンクを確認し、「SandboxへテストPinを投稿」を1回押します。
8. 成功時の Pin ID と確認リンクを確認します。同じ内容の再投稿では確認ダイアログが出ることも確認します。
9. 「保存トークンを削除」を押し、未接続になった後に再認証できることを確認します。

## エラー確認

画面には秘密情報を含まない短い説明を表示します。起動した PowerShell には、時刻、HTTP メソッド、パス、状態コード、内部エラー種別、Pinterest 側 HTTP 状態だけを JSON 形式で記録します。URL のクエリ、認可コード、Cookie、Secret、トークン、Pinterest 応答本文は記録しません。

主な区別：環境変数不足、OAuth 拒否、state 不一致、コード交換失敗、トークン期限切れ、scope 不足、ボード取得失敗、Pin 作成失敗、画像読込失敗、レート制限、ネットワーク障害、想定外応答。

## 自動テスト

通常テストは Pinterest API を呼ばず、モックだけを使用します。

```powershell
npm.cmd test
npm.cmd run check
```

`test/live/pinterest-api.live.test.js` は明示的に有効化しない限りスキップされ、Pin は作成しません。実トークンを用いた読み取り確認が必要な場合も、トークンをコマンド履歴へ直書きせずローカル環境変数で渡し、`RUN_PINTEREST_LIVE_TESTS=1` のときだけ実行してください。

## 審査動画の操作順

1. トップ画面と SANDBOX 表示
2. 「Pinterestに接続」
3. Pinterest 公式 OAuth 画面と要求権限
4. 本人による許可
5. ローカル画面の「接続済み」
6. ボード一覧取得
7. 本人所有ボード選択
8. 固定画像・入力内容の確認
9. Sandbox 投稿
10. 成功、Pin ID、Pinterest 上の結果確認
11. 保存トークン削除

録画前に PowerShell、`.env`、Pinterest の App Secret 表示、開発ツールの Cookie／通信詳細を閉じてください。Standard access の申請動画には OAuth 認証フローと実際の Pinterest 連携動作が必要です。公開するプライバシーポリシー URL は完全に読み込め、アプリと関連するドメイン上で公開されている必要があります。

## 審査用静的ページ

- `public-site/index.html`
- `public-site/privacy.html`

現在の公開ページには、次の確定情報を反映済みです。

- アプリ名: Chasing Echoes Studio Pin Publisher
- 運営名: Chasing Echoes Studio
- 公開問い合わせ先: ninth.knives.and.knuckles@gmail.com
- 制定日: 2026-07-21
- 最終更新日: 2026-07-21

公開前に上記の内容が最新かを本人が再確認してください。`public-site/` には秘密値、App ID、トークン、ローカルパスを入れません。

## 現行仕様メモ（2026-07-19確認）

- OAuth 認可画面: `https://www.pinterest.com/oauth/`
- Sandbox token/API: `https://api-sandbox.pinterest.com/v5`
- ボード一覧: `GET /boards`
- 画像 Pin 作成: `POST /pins`（`image_base64`）
- access token: 30日（`2592000` 秒）
- continuous refresh token: 60日。期限前に更新すると継続利用でき、期限切れ後は Authorization Code フローが必要です。
- 2025-09-25 より前に作成されたアプリにも対応するため、初回 token 交換では `continuous_refresh=true` を送ります。同日以降に作成されたアプリは自動的に continuous refresh token を使用します。
- Trial access では作成した Pin／ボードは作成者だけに見える Sandbox entity です。Standard access はレート制限と作成物の扱いが異なります。

公式資料: [OAuth とトークン](https://developers.pinterest.com/docs/getting-started/set-up-authentication-and-authorization/)、[Sandbox](https://developers.pinterest.com/docs/developer-tools/sandbox/)、[Access tiers と動画要件](https://developers.pinterest.com/docs/key-concepts/access-tiers/)、[アプリ接続と Redirect URI](https://developers.pinterest.com/docs/getting-started/connect-app/)、[Boards と Pins](https://developers.pinterest.com/docs/work-with-organic-content-and-users/create-boards-and-pins/)

## 第2段階以降（未実装）

Etsy API、商品一括取得、既存 Pin 照合、ID 紐付け、画像生成・文字組版、AI 文面生成、予約・定期実行、自動投稿、複数テンプレート／アカウント／ユーザー、分析、クラウド常時稼働は今回の範囲外です。まず本人が正規 OAuth と Sandbox 1件投稿を確認し、Trial／Standard access と公開ページの準備を終える必要があるため、まだ追加しません。
