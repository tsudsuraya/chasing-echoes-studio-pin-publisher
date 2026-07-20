# HANDOFF — Chasing Echoes Studio Pin Publisher

最終更新: 2026-07-21（Asia/Tokyo）

この文書は、別PC・別担当へプロジェクトを引き継ぎ、ChatGPTの澪さんを含む次担当が現状を再確認して作業を再開するための技術資料です。

> 現在のローカル絶対パス（参考）: `C:\Users\ツヅラヤ\Documents\Codex\2026-07-19\pinterest-1-pinterest-api-v5-1`
>
> このパスは現在のPC固有です。別PCではドライブ、ユーザー名、親フォルダーが変わるため、移行先のリポジトリパスへ読み替えてください。

## 1. プロジェクトの目的

### 確定事項

Pinterest API v5の正規OAuth 2.0 Authorization Codeフローを使用し、運営者本人がローカルPCから次の操作を手動確認できる、最小構成の投稿補助アプリを作るプロジェクトです。

1. PinterestへOAuth接続する。
2. Sandboxのボード一覧を取得する。
3. 本人所有ボードを選択する。
4. 固定テスト画像、タイトル、説明文、リンクを確認する。
5. Sandboxへ画像Pinを1件作成する。
6. Pin IDと結果を画面で確認する。

公開サイト上のアプリ名は **Chasing Echoes Studio Pin Publisher**、運営名は **Chasing Echoes Studio** です。将来はEtsyで公開している自社商品の情報をPinterest投稿候補へ反映しますが、現段階ではEtsy API連携は実装していません。

## 2. 現在までに決定した方針

### 確定事項

- WindowsのローカルPC上で動かす、一人用・内部用ツールとする。
- Node.js 20以上を使用し、外部npmパッケージやフレームワークは導入しない。
- データベースは使用しない。
- トークンはサーバープロセスのメモリ内セッションだけに保存し、再起動後は再認証する。
- Pinterest Sandboxを標準かつ唯一の接続先とし、Phase 1では本番環境を明示的に拒否する。
- 使用scopeは `boards:read`、`boards:write`、`pins:read`、`pins:write` とする。
- 固定PNG画像1枚で疎通を確認する。
- 投稿前の人間による確認と明示的な投稿操作を必須とする。
- グループボードへのSandbox投稿を避ける。
- ログイン、二段階認証、CAPTCHA、権限許可は本人が行い、自動突破しない。
- 公開説明ページはアプリ本体と分離した静的HTMLとする。
- 本番投稿、Etsy連携、画像生成、AI文面生成、予約、完全自動投稿はPhase 1に含めない。

### 将来再確認が必要な事項

PinterestのOAuth、トークン有効期限、access tier、審査動画要件は変更される可能性があります。README記載の公式仕様は2026-07-19時点の確認結果なので、申請直前に公式ドキュメントを再確認してください。

## 3. 実装済み機能

### サーバー・OAuth

- `.env`読込と必須変数検査
- Sandbox API URLの選択
- Production指定時の起動拒否
- OAuth開始URL生成
- 暗号学的乱数による `state` 生成
- `state` の10分有効期限と一定時間比較
- 不一致・期限切れ `state` の拒否
- サーバー側での認可コード交換
- Client Secretのブラウザー非公開
- access tokenとcontinuous refresh tokenの正規化・更新処理
- OAuth拒否・交換失敗時の利用者向けメッセージ

### Pinterest API

- `GET /boards` によるボード一覧取得とページング
- ボード名、ID、公開状態の画面表示
- `collaborator_count > 0` をグループボードとして選択・投稿対象外にする処理
- `POST /pins` と `image_base64` による固定PNG画像Pin作成
- 成功時のPin IDと確認リンク表示
- 401、403、429、ネットワーク、想定外応答などのエラー分類

### ローカル操作画面

- SANDBOX・本番無効表示
- 接続状態表示
- Pinterest接続・保存トークン削除
- ボード取得・選択
- 固定画像プレビュー
- タイトル、説明文、リンク入力
- 送信中の投稿ボタン無効化
- 同一内容の同時送信拒否
- 成功済み内容の再送前確認
- 成功・失敗結果表示

### 審査用公開サイト

- `public-site/index.html`
- `public-site/privacy.html`
- 英語主体、必要最小限の日本語補足
- アプリ名・運営名・目的・手動投稿フローの説明
- Etsy公開商品情報、Pinterestボード・Pin情報、OAuthトークンの取扱い説明
- 第三者販売をしないこと、削除方法、連携解除方法の説明
- JavaScript、外部CDN、解析タグ、フォーム、Cookie、外部画像なし
- HTTPS公開前提、スマホ対応、相対リンク

## 4. 未実装・未検証の項目

### 未検証

- 実際のPinterest開発者アプリを使ったOAuth成功
- 実Sandboxアカウントのボード取得
- 実Sandboxへの固定画像Pin 1件作成
- Pinterest上での作成結果確認
- refresh tokenを使った実環境での更新
- Trial access申請・承認
- Standard access申請・承認
- 審査動画の撮影・提出
- GitHub Pagesまたは独自ドメインでの公開

### 未実装（Phase 2以降）

- Etsy API連携、商品一括取得
- 既存Pinとの照合
- Etsy Listing IDとPin IDの紐付け
- Pinterest向け画像生成、文字組版
- AIによるタイトル・説明文生成
- 投稿予約、定期実行、完全自動投稿
- 複数テンプレート、複数アカウント、複数ユーザー
- 分析画面、クラウド常時稼働、モバイルアプリ

## 5. 現在のファイル構成

```text
.
├─ .env.example
├─ .gitignore
├─ HANDOFF.md                  # 本書
├─ README.md
├─ package.json
├─ assets/
│  └─ test-pin.png.base64
├─ public/
│  ├─ index.html
│  ├─ app.js
│  └─ styles.css
├─ public-site/
│  ├─ index.html
│  └─ privacy.html
├─ src/
│  ├─ app.js
│  ├─ config.js
│  ├─ env.js
│  ├─ errors.js
│  ├─ pinterest.js
│  ├─ security.js
│  └─ server.js
└─ test/
   ├─ config.test.js
   ├─ errors.test.js
   ├─ pinterest.mock.test.js
   ├─ security.test.js
   ├─ static-assets.test.js
   └─ live/
      └─ pinterest-api.live.test.js
```

`work/` と `outputs/` は作業補助用フォルダーであり、アプリ本体の必須ファイルではありません。

## 6. 重要ファイルと役割

| ファイル | 役割 |
|---|---|
| `README.md` | 現行仕様、起動方法、手動テスト、審査動画手順 |
| `.env.example` | 必要な環境変数名だけを示す安全なひな型 |
| `.gitignore` | `.env`、ログ、トークンファイルなどの除外 |
| `package.json` | Node.js要件と `start`、`test`、`check` コマンド |
| `src/server.js` | `.env`読込、設定検査、HTTPサーバー起動 |
| `src/app.js` | ルーティング、OAuthコールバック、API操作、静的ファイル配信 |
| `src/config.js` | Sandbox URL、必須変数、Production拒否、ポート検査 |
| `src/env.js` | `.env`ファイルの最小パーサー |
| `src/security.js` | `state`、署名付きセッション、マスキング、重複送信制御 |
| `src/pinterest.js` | OAuthトークン交換・更新、ボード取得、Pin作成 |
| `src/errors.js` | エラー分類と利用者向け日本語メッセージ |
| `public/` | ローカルアプリの人間向け操作画面 |
| `assets/test-pin.png.base64` | Sandbox疎通用の固定テスト画像 |
| `public-site/` | Pinterest登録・Standard access申請向け静的公開ページ |
| `test/` | モック中心の自動テストと任意の読み取り専用ライブテスト |

## 7. 現在のGit状態

### 確定事項

```text
Branch: main
Phase 1 base commit: ddf0bf91b646edca9791dac4e3a3670168dd9b90
Base commit summary: ddf0bf9 feat: implement Pinterest sandbox posting helper
Remote: 未設定
```

公開前仕上げは、次のメッセージのコミットにまとめます。コミットIDは環境ごとに `git log -1 --oneline` で確認してください。

```text
docs: prepare public site and handoff
```

`public-site`の2ファイルは、Pinterest登録・Standard access申請向けに英語主体の内容へ更新し、公開問い合わせ先、制定日、最終更新日を反映済みです。

確認コマンド:

```powershell
git status --short --branch
git log -1 --oneline
git remote -v
git diff -- public-site/index.html public-site/privacy.html
```

### `.git`権限に関する履歴

このPCのCodex管理サンドボックスでは、`.git`に一時SIDの書き込み拒否ACLが付与され、Codex内の通常Git操作が `Permission denied` になることがありました。所有者と親ACL継承を復旧し、初回コミット `ddf0bf9` は成功しています。

- ユーザーの通常PowerShellでは恒常的な管理者権限を要求しない構成です。
- 別PCにはこのサンドボックス固有問題を引き継がない想定です。
- Codex内だけで再発した場合、`.git`を削除したり広範囲へFullControlを付与したりせず、通常PowerShellでGit操作してください。

## 8. テスト結果

### 2026-07-20の最新結果

```text
node --test:
  Total:   19
  Passed:  18
  Skipped: 1
  Failed:  0

npm.cmd run check:
  Success
```

スキップされた1件は `test/live/pinterest-api.live.test.js` の読み取り専用Sandboxライブテストです。実トークンと明示的な有効化がない通常実行ではスキップされます。自動テストは実Pinを作成しません。

実行コマンド:

```powershell
npm.cmd test
npm.cmd run check
```

公開サイトについては、ローカルHTTP表示、UTF-8、HTMLタグ、相対リンク、外部リソース不使用、スマホ幅390pxで横スクロールなしを確認済みです。

## 9. セキュリティ上の注意

- App Secret、access token、refresh token、パスワード、2FAコードを本書・チャット・Issue・コミット・画面録画へ含めないでください。
- Pinterestのパスワードや2FAコードをAIへ入力しないでください。
- `.env`はGit対象外です。現在のリポジトリには `.env` が存在しません。
- トークンはメモリ内保存だけです。平文JSONへ永続保存しないでください。
- Client Secretやトークンをブラウザー、URL、ログへ送らないでください。
- CookieはローカルHTTP用の `HttpOnly; SameSite=Lax` です。一般公開Webサービスへそのまま転用しないでください。
- ローカルアプリ本体をインターネットへ公開しないでください。公開対象は `public-site/` の静的ページだけです。
- 公開ページへ秘密値、App ID、内部パス、トークンを追加しないでください。
- `.gitignore`は `.env`、`.env.*`、`*.log`、`logs/`、`tokens/`、`token*.json` を除外します。

秘密情報確認コマンド例:

```powershell
git status --short
git check-ignore -v -- .env .env.local tokens/token.json logs/app.log
git diff --check
```

## 10. `.env`に必要な変数名

実値はこの文書へ書かず、本人がローカルの `.env` にだけ入力します。

```env
PINTEREST_APP_ID=
PINTEREST_APP_SECRET=
PINTEREST_REDIRECT_URI=http://localhost:3000/oauth/callback
PINTEREST_ENVIRONMENT=sandbox
SESSION_SECRET=
PORT=3000
```

`SESSION_SECRET`は32文字以上のランダム値が必要です。生成結果は `.env` だけへ保存してください。

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

読み取り専用ライブテストを本人が明示的に行う場合だけ、次の任意変数をローカルで設定します。通常起動には不要です。値をコマンド履歴へ直書きしないでください。

```env
RUN_PINTEREST_LIVE_TESTS=
PINTEREST_SANDBOX_TEST_TOKEN=
```

## 11. Pinterest開発者画面で本人が行う作業

1. Pinterest Businessアカウントで開発者規約を確認する。
2. My appsからアプリを登録し、Trial accessを申請する。
3. App IDとApp Secretを本人だけが取得し、ローカル `.env` へ設定する。
4. Redirect URIとして次を文字単位で完全一致登録する。

```text
http://localhost:3000/oauth/callback
```

5. 公開サイト完成後、会社WebサイトまたはアプリURLとプライバシーポリシーURLを登録する。
6. OAuth画面で要求scopeを確認し、本人が許可する。
7. SandboxでOAuth、ボード取得、Pin 1件作成を手動確認する。
8. OAuth認証フローと実Pinterest連携を含む審査動画を撮影する。
9. 申請時点の公式要件を再確認してStandard accessを申請する。

ログイン、2FA、CAPTCHA、App Secret取得、権限許可は本人操作で行います。

## 12. GitHub Pages公開手順

`public-site/`だけを公開するため、`gh-pages`ブランチのルートへ送る方法を推奨します。公開情報は反映済みなので、まず作業ツリーがクリーンであることを確認してください。

```powershell
git status --short --branch
```

GitHub上で空のリポジトリを作り、リモートを設定します。`<...>` は本人の値へ置換してください。

```powershell
git remote add origin https://github.com/<GitHubユーザー名>/<リポジトリ名>.git
git push -u origin main
git subtree push --prefix public-site origin gh-pages
```

GitHubのリポジトリ画面で次を設定します。

1. `Settings` → `Pages`
2. `Source` → `Deploy from a branch`
3. Branch → `gh-pages`
4. Folder → `/(root)`
5. `Save`

想定URL:

```text
Application URL:
https://<GitHubユーザー名>.github.io/<リポジトリ名>/

Privacy Policy URL:
https://<GitHubユーザー名>.github.io/<リポジトリ名>/privacy.html
```

公開後はシークレットウィンドウから、ログイン不要・HTTPSで両URLが開くことを確認してください。現在はGitリモート未設定で、公開URLも未確定です。

## 13. 現在止まっている地点

### 確定事項

- Phase 1のコード実装とモック中心の自動テストは完了しています。
- Standard access向け公開ページ2枚の更新と公開情報の反映は完了しています。
- 公開前仕上げは `docs: prepare public site and handoff` としてコミットします。
- Gitリモートはありません。
- `.env`は作成されていません。
- Pinterest実資格情報を使ったライブ疎通は未実施です。

つまり、**GitHubリモートを作成して公開サイトをデプロイする直前**で止まっています。

### 2026-07-21 作業終了時の進捗

- Pinterestアプリ作成済み
- Trial access申請済み
- 現在の状態：審査中
- 承認後の次作業：Redirect URI設定、`.env`設定、OAuth疎通、Sandbox Pin作成確認

## 14. 次に行う作業

1. `git status --short --branch` で公開前仕上げコミット後の作業ツリーを確認する。
2. GitHubリポジトリを作成し、リモートを設定する。
3. `main` をpushする。
4. `public-site/`をGitHub Pagesへ公開する。
5. 公開URLとプライバシーポリシーURLをシークレットウィンドウで確認する。
6. Pinterest開発者画面でアプリ登録・Trial access申請・Redirect URI登録を本人が行う。
7. `.env.example`を`.env`へコピーし、本人がローカルで値を設定する。
8. `npm.cmd start`でローカルアプリを起動する。
9. OAuth接続、ボード取得、Sandbox Pin 1件作成、トークン削除・再認証を手動確認する。
10. 失敗した場合は秘密値を除いたエラー種別とHTTP状態だけを記録して修正する。
11. 成功後、OAuthと実連携を含む審査動画を撮影する。
12. 申請時点の公式資料を確認し、Standard access申請へ進む。
13. Standard accessまたはPhase 1の目的を達成するまでPhase 2機能へ進まない。

## 15. 既知の問題

- Pinterest実環境でのOAuth・API疎通は未検証です。
- `.env`がないため、現状のままではローカルアプリを正常起動できません。
- 公開問い合わせ先は `ninth.knives.and.knuckles@gmail.com`、制定日・最終更新日は `2026-07-21` として確定・反映済みです。変更時は公開ページとREADMEを同時更新してください。
- 公開サイト名は `Chasing Echoes Studio Pin Publisher` ですが、ローカルUIとREADMEの主見出しは汎用的な「Pinterest Sandbox 投稿補助」です。名称統一は未判断です。
- グループボード判定は `collaborator_count > 0` に基づき、モックでは検証済みですが実アカウント応答では未確認です。
- SandboxのPin確認リンクが実環境で期待どおり開くか未確認です。
- WindowsではGitがLFからCRLFへの変換警告を表示する場合があります。現時点で `git diff --check` は成功しています。
- Codex管理サンドボックス内では `.git`への書き込み拒否が再発する場合があります。通常PowerShellのGit操作を優先してください。

## 16. やってはいけないこと

- 本番投稿を有効にしない。
- 実App Secret、トークン、パスワード、2FAコードをAIへ渡さない。
- `.env`、ログ、トークンファイルをコミットしない。
- トークンを平文JSONへ恒久保存しない。
- Secret、トークン、認可コード、Cookie、Pinterest応答本文をログへ出さない。
- PinterestのパスワードやセッションCookieを収集しない。
- ログイン、2FA、CAPTCHA、権限許可を自動突破しない。
- 自動テストで実Pinを作成しない。
- グループボードへSandbox投稿しない。
- ローカルアプリ本体を一般公開しない。
- Etsy連携、AI生成、予約、自動投稿などをPhase 1完了前に追加しない。
- Pinterestのロゴや商標をアプリアイコンやアプリ名へ追加しない。
- `.git`権限問題に対して `.git`を削除したり、広範囲へ恒常的なFullControlを付与したりしない。

## 17. 澪さんへ確認してほしい点

### 必須確認

1. `git status --short --branch` が本書のGit状態と一致するか。
2. `public-site`のアプリ名、運営名、用途説明が本人の実態と一致するか。
3. 問い合わせ先とプライバシーポリシーの日付が公開前に置換されているか。
4. READMEの公開問い合わせ先と日付が公開ページと一致しているか。
5. ローカルUIとREADMEのアプリ名を公開サイト名へ統一するか。
6. Pinterest公式ドキュメントのOAuth、Sandbox、scope、トークン、Trial/Standard要件に変更がないか。
7. GitHub Pagesの公開URLがログインなし・HTTPSで完全に読み込めるか。
8. Pinterest開発者画面のRedirect URIと `.env` が完全一致するか。
9. 実ボード応答でグループボード判定に使うフィールドが期待どおりか。
10. 実Pin作成後のPin IDと確認リンクが期待どおりか。

### 判断が必要

- GitHubユーザー名、リポジトリ名、公開URL
- アプリ名をローカル画面・READMEまで統一するか
- Phase 1成功後にStandard access申請を先に行うか、別の検証を挟むか

## 18. 再開時に最初に確認するチェックリスト

- [ ] リポジトリの場所を確認した。絶対パスを移行先PCへ読み替えた。
- [ ] `git status --short --branch` を確認した。
- [ ] `git log -1 --oneline` を確認した。
- [ ] `git remote -v` を確認した。
- [ ] 公開前仕上げコミットと作業ツリーの状態を確認した。
- [ ] `.env`、ログ、トークンファイルがGit対象になっていないことを確認した。
- [ ] `node --version` が20以上であることを確認した。
- [ ] `npm.cmd test` を実行し、失敗がないことを確認した。
- [ ] `npm.cmd run check` を実行した。
- [ ] 公開ページの問い合わせ先 `ninth.knives.and.knuckles@gmail.com` と日付 `2026-07-21` を確認した。
- [ ] Pinterest公式ドキュメントの現行要件を確認した。
- [ ] GitHub Pagesの公開状態とURLを確認した。
- [ ] Pinterest開発者アプリとTrial accessの状態を本人へ確認した。
- [ ] Redirect URIが完全一致していることを確認した。
- [ ] `.env`の実値を表示・共有せず、必要変数名だけを確認した。
- [ ] 実操作前にSANDBOX・本番無効表示を確認した。
- [ ] 審査動画へ `.env`、Secret、Cookie、通信詳細が映らない準備をした。

## 次の一手

1. GitHubリモートを設定し、公開サイトをGitHub Pagesへデプロイする。
2. 公開URL確認後、本人操作でOAuth→ボード取得→Sandbox Pin 1件作成を確認する。
3. 成功を録画してからStandard access申請へ進み、Phase 2にはまだ着手しない。
