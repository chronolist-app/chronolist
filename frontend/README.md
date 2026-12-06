# Chronolist Frontend

アプリ起動を伴わない画像helperの実 Chromium 回帰は、Node.js 24 で `npm ci`、`npx playwright install chromium`、`npm run test:browser` を実行する。`.env` や E2E URL は不要。Linux でシステム依存も必要なら `install --with-deps chromium` を使う。
worktree 別のヘッドレス E2E と画像回帰の保証範囲は [ブラウザ検証手順](../docs/browser-verification.md) を参照する。

React / TypeScript / Viteで構築したSPA。開発時はVite、本番はNginxで静的ファイルを配信する。
以下のDockerコマンドはリポジトリルートで実行する。

## 開発環境

```sh
docker compose up -d --build frontend
```

`http://localhost:5173` を開く。Composeは `development` stageを使用し、ソースをマウントしてHMRを有効にする。
API URLは既存の `VITE_API_BASE_URL=http://localhost:8080` を使用する。
Dockerを使わない場合は `frontend` で `npm ci` を実行し、シェルの環境変数または `.env.local` に
`VITE_API_BASE_URL` を設定して `npm run dev` を実行する。
開発時は `config.js` を生成・読み込みしない。

複数worktreeでは[専用手順](../docs/development/worktrees.md)で環境を初期化する。
表示された `*.localhost` URLでアクセスすると、同じブラウザ内でも認証Cookieが環境ごとに分離される。

## 重大エラーDialog

`main.tsx` の `ErrorDialogProvider` がApiNotice・Snackbar・Router全体を包み、配下の画面は
`useErrorDialog()` の `showError(options)` だけで表示を要求する。画面ごとにDialogを描画しない。

```tsx
import { useErrorDialog } from '@/components/error-dialog/use-error-dialog';

const { showError } = useErrorDialog();
showError({
    title: '初期化に失敗しました',
    description: '接続を確認してから再試行してください。',
    actions: [
        { id: 'retry', label: '再試行', type: 'recover', run: async () => {
            const restored = await retryInitialization();
            return restored ? { success: true } : { success: false, message: '復旧できませんでした。' };
        } },
        { id: 'login', label: 'ログイン画面へ', type: 'navigate', to: '/login' },
        { id: 'reload', label: '再読み込み', type: 'reload' },
    ],
});
```

`retryInitialization` は呼び出し元の復旧処理を表す。公開型は `components/error-dialog/types.ts` の
`ErrorDialogOptions`・`ErrorDialogAction`・`RecoveryResult`・`ErrorDialogApi`。
title/descriptionは文字列、actionsはreadonly配列を受け付ける。idは操作ごとに一意とし、
配列順が表示順とTab順になる。先頭が主操作、残りが副操作で、狭い画面では縦に並ぶ。
actionsの未指定・空配列は「再読み込み」1つになる。

`recover.run` は同期または非同期で `{ success: true }` / `{ success: false, message?: string }` を返す。
呼び出し元が復旧を確認し、明示的に `success: true` を返したときだけ閉じる。
失敗・例外・不正な戻り値では元のエラーを維持する。messageは利用者向けの案内を渡し、例外の内部情報を転記しない。
実行中は全操作を無効にし、失敗後にすべて再び選べる。未完了処理のタイムアウトやキャンセルは設けない。
`navigate` はアプリ内パスへ `window.location.replace`、`reload` は `window.location.reload` で
ページ全体を切り替える。開始を復旧成功とは扱わず、documentが切り替わるまでDialogを維持する。
再読み込み後も問題が続く場合は、呼び出し元から改めて表示を要求する。

最初のエラーを保持し、表示中・復旧中の後続要求は破棄する。背景クリック・Escape・×では閉じず、
無条件のclose/dismiss APIは公開しない。APIエラー・レンダリング例外の自動検知や既存画面への移行は含まない。
未認証401の自動遷移は従来のAxios処理のままで、この基盤へ自動接続しない。
`/test` →「重大エラーDialog」（`/test/error-dialog`）で既定reload、同期/非同期復旧、遷移、複数操作、長文、既存通知との重なりを確認できる。

Node.js 24で `frontend/` から実行する。依存とブラウザの準備・専用環境は
[ブラウザ検証手順](../docs/browser-verification.md)を参照する。

| 検証 | コマンドと担当範囲 |
| --- | --- |
| 単体 | `npm test`：最初のエラー保持、復旧成否・競合・既定操作の状態管理 |
| 型 | `npx tsc --project tsconfig.app.json --noEmit`：公開アクション・結果型とclose/dismiss非公開（最終buildにも含む） |
| コンポーネント | `npm run test:browser -- error-dialog.spec.ts`：実Provider/Dialog、操作制限・配置、実documentのreload/遷移。API・Compose・.env不要 |
| E2E | `npm run test:e2e -- e2e/error-dialog.spec.ts`：専用アプリ環境でルートからの表示と実ApiNotice/Snackbarより前面での操作遮断を1シナリオで確認 |
| 最終チェック | `npm run lint`、`npm test`、`npm run build` |

## CSRF保護付きAPI通信

API呼び出しは既存の `src/utils/axios.ts` を通す。共通層が `GET /api/csrf` からトークンを取得し、
POST / PUT / PATCH / DELETEへ `X-CSRF-TOKEN` を付ける。Cookie送信は従来どおり
`withCredentials: true`。参照リクエストのためにトークンを取得・付与しない。
個々のAPI関数にCSRF処理を追加する必要はない。

トークンはメモリだけに保持し、同時取得は1つにまとめる。ログイン・ログアウト成功後は
古い取得処理を中止して再取得し、旧世代の取得結果や遅れて到着した403で新しい値を上書きしない。
API URLの設定方式（devのVITE_API_BASE_URL、prodの起動時API_BASE_URL）は変更しない。
共通クライアントに別OriginやAPI外のURLを渡しても、CSRFトークンを付与しない。

`403` かつ `code=CSRF_TOKEN_INVALID` の場合だけトークンを再取得し、全画面共通の通知で
画面の再読み込み・再操作を促す。失敗した状態変更要求はログイン・ログアウトを含めて自動再送しない。
既存画面が表示を楽観的に変更している場合もあるため、再読み込みで実際の保存状態を確認する。
通常の権限不足403をCSRFエラーとして扱わず、401は従来どおりログイン画面へ遷移する。
ログインAPIの401は画面遷移せず、既存の資格情報エラー表示に任せる。

初回トークン取得に失敗した場合は状態変更要求を送らず、通信確認を促す。
認証成功後の再取得失敗ではログイン・ログアウト自体の成功を維持し、次の操作時に再取得する。
ホーム画面のログアウトボタンも共通Axiosを使い、成功後に `/login?logout` へ遷移する。

### 自動テスト

既存のNode.js 24で標準テストランナーとTypeScriptの型除去を利用する。追加のテスト依存は不要。

```sh
docker compose exec -T frontend npm test
docker compose exec -T frontend npm run build
```

`tests/csrf-token-manager.test.ts` と `tests/api-client.test.ts` では実際のAxios interceptorと
テスト用adapterを使い、同時取得、認証世代の競合、取得・復旧失敗、再送防止、401と403の区別を検証する。
ブラウザ・Cookie・Backendとの結合確認は、下記のローカルHTTPS検証と実ブラウザの確認を組み合わせる。

## 本番イメージのビルド

```sh
docker build --target production -t chronolist-frontend:local ./frontend
```

API URLの指定は不要。Node.jsのstageで `npm ci` と `npm run build` を実行し、
生成した `dist` をNginxの `production` stageへコピーする。
最終stageが `production` なので `--target production` は省略可能。
runtimeにはNginxと設定生成用のjqを配置し、Node.js・npmは含めない。
`.env*`、`node_modules`、`dist` は `.dockerignore` でビルドコンテキストから除外する。

## 本番イメージの起動

```sh
docker run -d --name chronolist-frontend-local -p 127.0.0.1:5174:80 -e API_BASE_URL=http://localhost:8080 chronolist-frontend:local
docker logs chronolist-frontend-local
```

`http://localhost:5174` で画面を確認する。
起動時に `API_BASE_URL` を検証し、`/usr/share/nginx/html/config.js` を生成してからNginxを起動する。
設定ファイルはアプリのJavaScriptより先に読み込まれる。

| 項目 | ルール |
| --- | --- |
| URLの例 | `https://api.example.com`、`https://example.com/backend/` |
| 接続元 | ブラウザから到達できるURLを指定。APIプロキシ使用時は公開Frontend Originを指定し、内部サービス名はBACKEND_UPSTREAMへ設定 |
| APIパス | `/api/` を含めない。Axiosが `api/` を付与する |
| 末尾スラッシュ | `getApiBaseUrl()` が1つに正規化する |
| スキーム | HTTPまたはHTTPSの絶対URL |
| 使用できない値 | 空値、認証情報、クエリ、フラグメント、空白、バックスラッシュ、不正なポート |
| 設定不備 | 未設定・不正値では起動に失敗する。ログで原因を確認する |

`config.js` はブラウザに公開されるため、認証情報を含めない。
API URL専用の `src/config/apiBaseUrl.ts` が `getApiBaseUrl()` を公開する。
開発時の `import.meta.env.VITE_API_BASE_URL` と本番の `window.__APP_CONFIG__.API_BASE_URL` の切り替え、
未設定チェック、URL検証、末尾スラッシュ調整をここに集約する。
本番設定の欠落時に開発用の値へフォールバックしない。

### 開発Backendとの通信確認

開発Backendの既定の許可Originは `http://localhost:5173`。
上記の5174番からBackendへ直接接続する場合は、Backend側のFRONTEND_ORIGINへ5174番を
追加して再起動するか、下記のように既定の5173番で検証する。
許可Originは環境設定で変更でき、Controllerの修正は不要。

既存の開発Backendと通信確認する場合は、開発Frontendを一時停止し、本番Frontendを5173番で起動する。

```sh
docker compose stop frontend
docker run -d --name chronolist-frontend-check -p 127.0.0.1:5173:80 -e API_BASE_URL=http://localhost:8080 chronolist-frontend:local
```

検証後は検証コンテナを停止・削除して開発Frontendを戻す。Backendの再起動は不要。

```sh
docker stop chronolist-frontend-check
docker rm chronolist-frontend-check
docker compose start frontend
```

## 同一OriginでのAPI公開

提供するNginxイメージは、静的配信に加えて内部BackendへのAPI転送を扱う。
この機能はホスティングサービスに依存しない。配置先のネットワークに応じて到達先を指定する。

| 設定 | 内容 |
| --- | --- |
| Frontend API_BASE_URL | ブラウザから到達できる公開HTTPS Origin |
| Frontend BACKEND_UPSTREAM | Nginxからだけ到達できるBackendのHTTP Origin |
| Backend FRONTEND_ORIGIN | 公開FrontendのOrigin |
| Backend SERVER_PORT | 内部HTTP待受ポート。既定8080 |

Cloud Runの2コンテナ配置は [任意の配置例](../examples/cloud-run/README.md) に分離している。

API_BASE_URLとFRONTEND_ORIGINは同じ公開Originを指定する。BACKEND_UPSTREAM指定時の
API_BASE_URLはパスなしのOrigin（末尾 `/` は可）が必須。BACKEND_UPSTREAMはプライベートな
HTTP Originだけを受け付け、認証情報・パス・クエリ・フラグメントや不正ポートを拒否する。
上流の名前・アドレスは配置先で決める。別コンテナ同士のlocalhost通信が使えるかは実行環境による。

Nginxは `/api/*` のパスを維持して転送し、Cookie・Set-Cookie・Originをそのまま扱う。
HostとX-Forwarded-Host / Proto / Portは公開API_BASE_URLから生成し、呼出元が指定した
Forwarded・X-Forwarded-Prefix / Sslは除去する。X-Forwarded-Forは入口の接続元アドレスで上書きする。
Backendはprodで転送情報を解釈するため、バックエンドのポートを直接外部公開しない。
Cookie属性はBackendが管理し、Nginxでは書き換えない。

APIの401 / 403等をSPAのindex.htmlへ置き換えない。`/api` 自体はJSONの404を返す。
BACKEND_UPSTREAM未設定なら静的配信・外部API直接接続の既存モードを維持し、Nginxへの
`/api/*` はJSONの404（API_PROXY_NOT_CONFIGURED）とする。
設定変更にはコンテナの再作成が必要。配置先に応じてBackendの起動順・疎通確認を設定する。

### 転送設定とローカルHTTPSの検証

```powershell
docker build --target production -t chronolist-frontend:local ./frontend
$testDirectory = (Resolve-Path ./frontend/tests).Path
docker run --rm --mount "type=bind,source=$testDirectory,target=/tests,readonly" --entrypoint sh chronolist-frontend:local /tests/api-config.test.sh
docker run --rm --mount "type=bind,source=$testDirectory,target=/tests,readonly" --entrypoint sh chronolist-frontend:local /tests/api-proxy.test.sh
docker compose exec -T backend sh ./gradlew bootJar --no-daemon
docker build --target development -t chronolist-backend:local ./backend
./frontend/tests/api-proxy-integration.ps1 -FrontendImage chronolist-frontend:local -BackendImage chronolist-backend:local
```

HTTPS結合スクリプトはJava 25入りBackendイメージを利用し、
ビルド済みJARを直接起動する。イメージ名が異なる場合はBackendImage / FrontendImage引数で指定する。
PowerShell 7・Docker・curl.exeを使用する。
prod設定のBackendを使うが、DB接続とSQL初期化は使い捨てH2向けにテスト時だけ上書きする。
本番DB接続情報やローカル.envは読み込まない。この上書きを実デプロイへコピーしない。

一時TLS入口→HTTPのFrontend Nginx→HTTPのBackendという構成で、外部のTLS終端と内部転送を検証する。
curlの `--cacert` で一時証明書とホスト名を検証し、TLS検証の無効化やPCの信頼設定変更は行わない。
終了時に専用コンテナ・ネットワーク・証明書を削除する。通常の開発コンテナは停止しない。
配置先のネットワークやTiDB互換性の検証とは区別する。

## API URLの変更

同じイメージで、環境変数を変更してコンテナを再作成する。
以下は5174番のローカル確認用コンテナの変更例。

```sh
docker stop chronolist-frontend-local
docker rm chronolist-frontend-local
docker run -d --name chronolist-frontend-local -p 127.0.0.1:5174:80 -e API_BASE_URL=https://api.example.com chronolist-frontend:local
```

イメージの再ビルドは不要。既存コンテナの `docker restart` だけでは環境変数を変更できない。
以前の `config.js` をマウントする必要はない。起動済みの画面はリロードして新しい設定を読み込む。

## 配信・キャッシュ設定

| パス | 応答 |
| --- | --- |
| React Routerの画面URL | ファイルが存在しなければ `index.html` を返す |
| `/index.html` | `Cache-Control: no-cache` で利用前に更新を確認する |
| `/config.js` | `Cache-Control: no-store`。欠落時は404 |
| `/assets/` | 静的ファイルを配信。存在しなければ404 |

`npm run preview` は起動時設定を生成しない。本番成果物の動作確認にはDockerイメージを使う。

## 動作確認

以下は再実行するための確認項目。各環境の実施結果は運用・リリース記録として別途管理する。

1. API URL未指定で本番イメージをビルドする。
2. `API_BASE_URL` を指定して起動し、`/config.js` の値と `no-store` を確認する。
3. `/`、`/login`、`/signup`、`/scheduler`、`/todolist`、`/timeblocking`、`/test`、`/test/todolist`、`/test/scheduler` へ直接アクセスし、リロードでも表示されることを確認する。
4. ヘッダーから各画面・ホームへ移動する。
5. 開発Backendの検証用ユーザーでログインし、各画面のデータ取得を確認する。
6. 同一イメージを異なるAPI URLで再作成し、リロード後の設定・通信先が切り替わることを確認する。
7. 未設定・不正な `API_BASE_URL` では起動に失敗することを確認する。
8. 存在しない `/assets/missing.js` と、削除した `/config.js` が404になり、HTMLへfallbackしないことを確認する。
9. 検証後に開発Frontendを戻し、ログイン・API通信が動くことを確認する。

設定生成・欠落の検証には使い捨てコンテナを使用する。
本番の配置先ではHTTPS、認証・CSRF、データ保持を実際のネットワーク経由で別途確認する。

### 起動時URL検証の回帰テスト

本番イメージをビルドした後、PowerShellで次を実行する。
テストは一時コンテナで実行し、正常なドメイン・IPv4・IPv6、
不正URL、未設定での起動失敗と設定ファイル生成を確認する。

```powershell
$testDirectory = (Resolve-Path ./frontend/tests).Path
docker run --rm --mount "type=bind,source=$testDirectory,target=/tests,readonly" --entrypoint sh chronolist-frontend:local /tests/api-config.test.sh
```

IPv4は4組の10進数（各0〜255、不要な先頭ゼロなし）を指定する。
IPv6は角括弧で囲んだ16進表記を使用する。

## ブロック幅と配置境界

保存できる幅は有限の整数の1〜1440分。画面の幅入力はスロット分数の倍数を使用し、APIでは非スロット幅も受理する。
配置済みブロックの開始は00:00以上24:00未満、終了は24:00以下とする。終了時刻入力はHH:mm形式で24:00を指定でき、幅を維持して開始を逆算する。
不正な直接編集はエラーを表示し、保存要求と楽観的なリポジトリ更新を行わない。

同じ表の通常の配置済みブロックのドラッグは、幅を維持して開始を00:00〜最終の有効スロットへ補正する。
HOLD・テンプレート・別表からの配置は範囲外を拒否する。プレビューと確定は同じ計算を使う。
読込時に既存データを修正・削除しない。既存の日またぎブロックは表示を維持し、詳細にエラーと修正経路を表示する。
不正幅は描画だけ15分相当の高さにし、選択して幅を修正できる。

回帰確認は npm test、npm run build とBackendの BlockBoundaryApiTests を実行する。
幅と配置境界の両方が不正な既存ブロックは、詳細の「00:00・スロット分数に修正」を明示的に押すことで同時修正できる。API保存成功後に表示へ反映する。

ブロックの子タスクは専用APIの成功後だけ一覧とリポジトリに反映する。幅や配置時刻が不正な既存ブロックでも子タスクは編集でき、ブロック全体の更新APIは呼ばない。処理中の重複操作を抑止し、失敗時は保存済みの内容とエラーを表示する。選択を切り替えた後の完了は元ブロックのタスクだけに反映する。
## 共通入力欄 CHTextField

`src/components/CHTextField.tsx` は内部に MUI TextField を使用する共通入力欄です。
呼出側は React 標準の入力属性と `CHTextFieldProps` を使用します。MUI の型、`sx`、`slotProps` は公開しません。

| Props | 用途・既定値 |
| --- | --- |
| `label`, `helperText` | ラベル・補助文（ReactNode）。省略時は表示しません。 |
| `error` | エラー表示。補助文と併用します。 |
| `required`, `disabled`, `readOnly` | 必須・無効・読み取り専用を入力要素へ渡します。 |
| `size` | `"small"` / `"medium"`。HTML の文字幅指定とは異なります。 |
| `fullWidth` | 親要素の幅に合わせます。 |
| `multiline`, `rows` | 複数行入力・行数。通常は単一行です。 |
| `type`, `name`, `value`, `defaultValue`, `onChange` など | React 標準の input 属性。`password`、`number`、`min` / `max` / `step`、`autoComplete`、`onBlur` / `onKeyDown`、`aria-*` も使用できます。 |
| `id`, `aria-describedby` | ID 省略時はインスタンス固有の ID を生成します。ラベル・補助文を自動で関連付け、外部の説明 ID も保持します。 |

外観・サイズ・全幅・状態を省略した場合は既存の Theme の既定値を使用します。
Theme に指定がない場合は MUI の標準（outlined / medium / 単一行、必須・無効・エラー・全幅は false）です。
入力要素用の `className` / `style` / `aria-*` は内部の input または textarea に渡ります。
イベントの入力要素型は `HTMLInputElement | HTMLTextAreaElement` で、どちらも `event.target.value` を使用できます。
イベントはネイティブの input / textarea を対象とし、`event.currentTarget` もその入力要素です。
`onAnimationStart` と `aria-invalid` は内部管理のため公開しません。前者はMUIの自動入力検知、後者は `error` を正本とする状態通知に使用します。
JavaScript等から指定されても内部管理を上書きしません。その他の標準入力イベントは使用できます。
`id=""` もID省略時と同様に生成IDを使います。
ネイティブの `date` / `time` / `datetime-local` / `month` / `week` は、空値でも入力表示と重ならないようラベルを縮小します（`multiline` は対象外）。
MUI TextField のルート要素へのイベント指定と異なり、外枠のクリックは対象外です。
既存の Enter 確定処理を移す場合は、入力要素の `blur()` を呼び、保存処理を `onBlur` にまとめられます。

```tsx
import CHTextField from "@/components/CHTextField";

// 呼出元のコンポーネント内で状態を管理する。
const [title, setTitle] = useState("");
const [error, setError] = useState(false);

<CHTextField label="タイトル" value={title} fullWidth
    error={error} helperText={error ? "タイトルを入力してください" : undefined}
    onChange={event => { setTitle(event.target.value); setError(false); }} />;
<CHTextField label="パスワード" type="password" name="password"
    autoComplete="current-password" required size="small" />;
<CHTextField label="Enterで確定" defaultValue={title}
    onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
    onBlur={event => setTitle(event.currentTarget.value)} />;
```

Scheduler の予定作成 Title の先行導入に加え、CHRON-204 の対象15箇所を移行済みです。
対象は Scheduler のメモ2箇所、TimeBlocking 作成フォーム4箇所と詳細の幅・From・To、
ToDo の新規タスク名と詳細メモ、Login・Signup の各ID・パスワードです。
日付・時刻の専用入力（DatePicker・DateTimePicker・ネイティブの date/time）、
NumberField・BlockWidthField、EditableText、選択・チェックボックス類はCHRON-204の文字入力移行の対象外です。
TimeBlocking 詳細の From・To は狭幅で縦並び、600px以上で横並びにしています。
ToDo の既存の左右配置は変更しておらず、375pxでは詳細メモへの横スクロールが必要です。
入力幅の検証では通常のスクロールで対象を表示してから確認します。
`npm test` で DOM、`npm run build` の `tsc -b` で公開型の正例・負例を検証します。
型検証専用の `tests/types/chtextfield.type-test.tsx` は実行時のバンドルには含めません。
`npm run test:e2e -- e2e/chtextfield.spec.ts e2e/chtextfield-migration.spec.ts` で実 API の保存・再読込と
375px / 1280px の状態・キーボード操作、移行対象の入力・検証・保存タイミングと認証を検証します。
状態一覧は開発用 Vite が通常配信する
`/e2e/chtextfield.html` から専用 harness を読み込みます。実アプリと同じBootstrap CSSを先に読み込み、
状態コンポーネントと描画entryは分離しています。検証 HTML は本番ビルドの入力に含めず、
製品の画面にも登録しません。この状態検証は開発用 Vite を対象とし、ビルド済みフロントエンドや HTTPS 環境への対応は含みません。
状態テストは `/@vite/client` のJavaScript応答で開発用Viteを確認します。404やビルド済みSPAのHTML応答なら、理由を表示して状態テストだけをskipします。
Scheduler等の実画面テストは継続します。通信障害・5xx・開発用Viteでのharness不具合は失敗として扱います。
自動入力検知の検証は `mui-auto-fill` のAnimationEventによるMUI内部処理の確認で、実際のパスワードマネージャーの動作確認ではありません。

## 共通文字表示 CHTypography

`src/components/CHTypography.tsx` をdefault importして使います。公開型はReact標準のHTML属性を基にした `CHTypographyProps` です。MUIの型・`sx`・`slotProps`・`component` は公開しません。

| variant | テーマの文字スタイル | 既定HTML要素 |
| --- | --- | --- |
| `pageTitle` | h4 | h1 |
| `sectionTitle` | h5 | h2 |
| `title` | h6 | h3 |
| `body`（既定） | body1 | p |
| `bodySmall` | body2 | p |
| `caption` | caption | span |
| `displayTitle` | h2 | h2 |
| `label` | subtitle2 | p |
| `inherit` | 親の文字書式 | span |

| Props | 用途・既定値 |
| --- | --- |
| `as` | h1〜h6 / p / span / div / dt / dd。variantの文字スタイルを変えずにHTML要素を指定します。 |
| `color` | `inherit`（既定、親の色）/ `text`（text.primary）/ `muted`（text.secondary）/ `danger`（error.main）。 |
| `weight` | `regular` / `medium` / `bold`。テーマのfontWeightRegular / fontWeightMedium / fontWeightBoldを使用し、省略時はvariantの太さを保持します。 |
| `children`, `id`, `className`, `aria-*`, イベントなど | React標準のHTML属性を実要素へ渡します。イベントのcurrentTargetはHTMLElementです。 |
| `style` | 標準CSSです。テーマのキーやレスポンシブオブジェクトを渡すAPIではありません。 |

文字サイズ・行高・フォント・メディアクエリは既存ThemeProviderの対応スタイルから反映します。
`inherit` はfontFamily / fontSize / fontWeight / lineHeight / letterSpacingを親から継承します。
Bootstrapの見出しやラベルなど、親の文字書式を保つ場合に使います。標準`style`の指定は用途の書式より優先します。
`as` は見出しの階層など文書構造に合わせ、サイズを変える目的には使いません。`dt` / `dd` は `dl` 内に置いてください。
長文の折返し条件やコンテナ寸法は呼出側で指定します（例：親に `overflowWrap: "anywhere"`）。refや任意コンポーネントへの置換は公開しません。

```tsx
import CHTypography from "@/components/CHTypography";

<CHTypography variant="pageTitle">今日の予定</CHTypography>;
<CHTypography variant="title" as="h6">ブロックタイトル</CHTypography>;
<CHTypography variant="bodySmall" color="muted">補足説明</CHTypography>;
<CHTypography color="danger" weight="bold" role="alert">保存できませんでした</CHTypography>;
```

`node --test tests/chtypography.test.ts` で既定要素と標準属性を、`npx tsc -p tsconfig.app.json --noEmit` で公開型の正例・負例を検証します。
開発用Viteの `/e2e/chtypography.html` に状態一覧を用意しています。Bootstrap読込と描画entryを分け、一覧コンポーネントはimportだけでは描画しません。製品ルート・本番ビルド入力には含めません。
明示した `E2E_BASE_URL` / `E2E_API_BASE_URL`（同一の *.localhost ホスト、別ポート）を指定し、`npm run test:e2e -- e2e/chtypography.spec.ts --grep 状態一覧` で375px / 1280px、全variant、要素変更、明暗テーマ、色・太さ、テーマ変更・メディアクエリ、長文の折返しを確認します。開発用Vite以外は対象外です。

### Editableの文字表示

EditableText / EditableDateText / EditableNumberTextは表示にCHTypographyを使います。
公開propsは既存のvalue / onChange（日付はminDateも）に加え、`variant?: CHTypographyVariant`、
`as?: CHTypographyElement`、`style?: React.CSSProperties`、`className?: string`です。
variant省略時の表示はbody / pです。asは表示側のHTML要素を指定します。
styleとclassNameは表示側と編集入力のルートに適用します。
MUI Inputを使用する入力要素のfontとletterSpacingはInputルートから継承します。配置や余白はルートに適用し、実入力要素の既存の左揃えとpaddingを保ちます。
EditableDateTextの日付編集はCHDatePickerを使用します。ダブルクリックで自動フォーカスし、Enter・Escape・操作範囲外へのblurで一度確定します。カレンダー内部の操作では編集を継続し、空・不正・minDate未満は通知せず外部valueへ戻します。通知する日付はローカル午前0時で、通常予定の時刻保持は呼出側で行います。ほかの編集入力はMUI Inputを内部で使用します。
Schedulerの大見出しにはdisplayTitle / h2、TimeBlocking詳細タイトルの固有サイズには標準styleの3rem / boldを使います。
`npm run test:e2e -- e2e/chtypography.spec.ts`で外部値同期・入力書式・確定操作・日付下限も確認します。

### TimeBlockingの文字表示と標準CSS

TimeTableの日付・小見出し、領域の読み込み表示、凡例、予定タイトル・詳細の独立した文字はCHTypographyを使用します。
小見出しは`variant="label" as="h2"`、予定タイトルは`variant="bodySmall" as="span"`、詳細は`as="dt" / "dd"`で既存の意味構造を保ちます。
`src/feature/timeblocking/components/timeblocking-typography.css`に、文字に付随する配置・余白・折返しを集約しています。
日付の30pxは既存画面固有のサイズとして残し、`p.ch-timeblocking-date`で共通bodyの文字サイズより優先します。
見出しの600pxブレークポイントと左右4pxは、既存テーマのsmとspacing(0.5)に相当します。
凡例は横書きを保ち、動的なtopと罫線幅だけを標準styleで渡します。詳細メモの改行と長い単語の折返しもCSSで維持します。

予定詳細のDialogTitle、取得失敗のAlert、CHButtonなどが所有する文字列は、それぞれの見出し・通知・操作の責務に含まれるため、CHTypographyで二重に包みません。
Box/Stackの領域配置や入力コントロール、先行移行済みTimeBlockViewのレイアウト用sxは対象に含めません。
`npm run test:e2e -- e2e/chtypography-migration.spec.ts --grep TimeBlocking`は専用環境の実APIで375px / 1280pxを確認し、
読み込みstatus、文字書式・凡例位置、通常/終日予定、dt/dd・改行メモ、予定詳細と編集リンクを検証します。
各テストの`timeblocking-typography.json`添付には実DOMの文字書式・余白・配置を記録します。

### Schedulerの文字表示

予定作成モーダルとSidePanelの「終日」はCHTypographyのbody / pで表示し、チェックボックスとの既存の並びを維持します。
FullCalendarのeventContentで描画する時刻・タイトルとSidePanelのカラーは、外側のlabelを保ち、内側に`as="span" variant="inherit"`を使います。
これにより既存のlabel構造、Bootstrapのpaddingクラス、予定の動的な文字色と親フォントを維持します。
FullCalendarが生成する日付・月見出し・ボタン等のDOM、およびPicker・フォーム・構造コンポーネントが所有するラベルは各コンポーネントの責務とし、二重ラップしません。
既存labelと入力の関連付けや、終日範囲変換・APIの処理は文字移行では変更しません。
`npm run test:e2e -- e2e/chtypography-migration.spec.ts --grep Scheduler`で375px / 1280pxの独自ラベル、
通常・終日切替、作成保存、SidePanelのタイトル・日付・時刻編集と保存後再読込を実APIで検証します。
`scheduler-typography.json`添付に表示・入力の文字書式と配置を記録します。
Schedulerはmd未満（900px未満）ではカレンダーとSidePanelを縦に配置し、詳細の入力に画面幅を使います。下方のメモや上方の削除操作へは必要に応じて縦スクロールします。md以上は横並びとし、詳細欄の最小幅22.5rem（通常の16px基準で360px）を優先してカレンダーが残幅を使います。十分広い画面では既存の3:1へ戻ります。375pxの既存保存ケースで年月日欄の被覆・隣接操作・スクロール・保存要求1回を確認し、`--grep 配置境界`は保存を伴わず900px/1280pxの詳細content領域内への収まり、899px→900pxの配置・選択操作、1600pxでの3:1復帰を確認します。375pxの保存と部品ハーネスは既存の成功検証を再利用します。

### ToDo・認証画面の継承と対象範囲

ToDoのヘッダー・タイトル・優先度・期日・詳細の独立ラベル・モーダル文言はCHTypographyのspan / inheritで親の書式を継承します。
PriorityDisplayTextとDueDisplayText自身が文字表示を担当し、呼出し側で二重に包みません。
一覧はMUI Tableでヘッダーと本文の列幅を共有し、内容に応じた列幅と完了行の取り消し線を使います。期日なしの空の日時divも維持します。
`#todolist-page`の`fontSize: "clamp(20px, 1.2vw, 40px)"`はMUIのsxで指定し、表のセルとネイティブ日付・時刻入力へ継承します。
selectは既存Bootstrapの16pxを保ちます。行の選択表示はTableRowのselectedとMUI標準の背景色を使い、旧列幅CSSと`.selected-label`への依存は削除しています。
一覧と詳細は左右に配置し、一覧のスクロールはTableContainer内に収めます。表示・操作の確認対象はPCで、375px・モバイルは対象外です。

Login/Signupのh1やSignupエラー・削除確認のpは外側を保ち、内側をspan / inheritにしてBootstrapの見出しサイズ・段落余白を維持します。
ログインエラーのrole=alertとred、ログアウト通知のblueを保ち、既存になかった通知roleやlabel関連付けは追加しません。
CHTextField/PullDown/CheckBox/Button、DialogTitle/DialogContentText/Modal.Title/Alert/Snackbar、Divider/ListItemTextなどの操作・構造コンポーネント所有文字は二重に包みません。
Tester、未参照のVite雛形、FullCalendar生成DOMも対象外です。文字以外のBox/Stack/Modal配置用sx・SxPropsはこの移行の対象に含めません。
本番画面の独立した文字とEditable表示はCHTypographyを経由し、MUI Typographyの直接利用はCHTypography内部に限定しています。

`npm run test:e2e -- e2e/chtypography-migration.spec.ts --grep 'ToDo|Auth'`で両幅の一覧/詳細/モーダル、期日3種、完了/削除、認証通知を検証します。
添付JSONは外側の要素に加え、実際に文字を描く内側の要素のフォント・色も記録します。
全体確認は`npm run lint`、`npm test`、`npm run test:browser`、`npm run build`と、
専用環境で`npm run test:e2e -- e2e/chtypography.spec.ts e2e/chtypography-migration.spec.ts`を実行します。

## CHDropdown（単一選択）

`src/components/CHDropdown.tsx`は親が値を管理するnative selectです。
CHDropdownはdefault import、CHDropdownOption / CHDropdownPropsはnamed type importします。

```tsx
import CHDropdown, { type CHDropdownOption } from './src/components/CHDropdown';
import { PriorityEnum, type Priority } from './src/types/todolist/statics';

const options: readonly CHDropdownOption<Priority>[] = [
    { value: PriorityEnum.HIGH, label: "高" },
    { value: PriorityEnum.MIDDLE, label: "中" },
    { value: PriorityEnum.LOW, label: "低" },
];
<CHDropdown<Priority> options={options} value={priority} onChange={setPriority}
    label="優先度" helperText="選択してください" fullWidth />
```

親はPriorityまたは空文字のstateを持ちます。文字列enum・readonly optionsに対応し、onChangeは型付きの値を返します。
リテラルの選択肢は`as const`で値の推論を保ちます。valueと通知型はoptionsから推論し、選択肢外の値を型検査で拒否します。

| Props | 契約・適用先 |
| --- | --- |
| options | readonly { value: T; label: string }[]。valueは一意の非空文字列 |
| value / onChange | Tまたは未選択の空文字 / (value: T) => void |
| label / helperText | ReactNode。labelはselectと関連付け、補足は0も表示 |
| error / required / disabled | boolean。エラーARIA・必須検証・操作不可を反映 |
| size / fullWidth | small / medium（既定medium）、全幅指定 |
| id / name / aria-label / aria-describedby | selectへ適用。ID省略時は生成。外部説明と補足IDを併合 |
| className / style | 外側のFormControlへ適用 |
| onBlur / onFocus / onKeyDown等 | 標準selectイベント。currentTargetはHTMLSelectElement |

その他の標準select属性もselectへ渡します。aria-invalidはerrorから管理します。
defaultValue・multiple・children・MUI専用属性（sx / slotProps）は公開しません。
空options、空文字、実行時の不一致valueは空表示とし、props更新だけでは通知しません。
親から値を変えると即座に追従します。実在する選択肢の選択時だけonChangeを通知し、親がvalueを更新します。
空文字は未選択用として予約され、通知しません。必須時は未選択をnative validationで判定します。
外側labelを使う場合はidとhtmlForを合わせ、label Propsを重ねません。

`node --test tests/chdropdown.test.ts`で静的表示、`npx tsc -p tsconfig.app.json --noEmit`で公開型を検証します。
[専用ブラウザ環境](../docs/browser-verification.md)で`npm run test:e2e -- e2e/chdropdown.spec.ts --grep 状態一覧`を実行し、
375px / 1280pxの同期・通知・キーボード・必須・無効・折返しを確認します。
状態一覧は開発用Viteの`/e2e/chdropdown.html`からのみ描画し、本番ルートには含めません。

## CHCheckbox（チェック欄）

`src/components/CHCheckbox.tsx`はMUIの外観と標準inputの操作を持つ共通チェック欄です。
CHCheckboxはdefault import、CHCheckboxPropsはnamed type importします。

```tsx
import { useState } from 'react';
import CHCheckbox, { type CHCheckboxProps } from './src/components/CHCheckbox';

const [checked, setChecked] = useState(false);
const attributes: CHCheckboxProps = { checked, onChange: setChecked, label: '選択' };
<CHCheckbox {...attributes} />
<CHCheckbox defaultChecked label="初期選択" onChange={value => console.log(value)} />
<CHCheckbox aria-label="タスクを削除" checked={false} onChange={() => removeTask()} />
```

| Props | 契約・適用先 |
| --- | --- |
| checked / onChange | 制御型。boolean / (checked: boolean) => voidを両方指定 |
| defaultChecked / onChange | 非制御型。初期値は省略時false。通知先は任意 |
| label | ReactNode。生成または指定したinputのIDへ関連付け |
| disabled / required | 標準inputの無効・必須検証を反映 |
| size | small / medium。既定medium |
| id / name / value / aria-label / aria-describedby | 実inputへ適用 |
| className / style | 外側のspanへ適用 |
| onClick / onFocus / onBlur / onKeyDown等 | 実inputの標準イベント。currentTargetはHTMLInputElement |

選択色はThemeのprimaryに統一し、colorは公開しません。MUIのsx / slotProps / inputPropsも公開しません。
checkedとdefaultCheckedは同時指定できません。制御型では親の値更新に追従し、操作時だけbooleanを通知します。
非制御型のdefaultCheckedは初期値だけに使い、変更後のdefaultCheckedに現在値を再同期しません。
実行中に制御型と非制御型を切り替えません。ラベルなしの操作にはaria-labelを付けます。
ToDo一覧・詳細とScheduler作成モーダル・SidePanelの4箇所は、親の値をcheckedへ渡して選択状態を同期します。
旧`components/checkbox.tsx`は削除済みです。

`node --test tests/chcheckbox.test.ts`で静的表示、`npx tsc -p tsconfig.app.json --noEmit`で公開型を検証します。
[専用ブラウザ環境](../docs/browser-verification.md)で`npm run test:e2e -- e2e/chcheckbox.spec.ts --grep 状態一覧`を実行し、
375px / 1280pxの状態管理・通知・Tab/Space・必須・無効・ARIA・折返し・サイズ・Theme色を確認します。
状態一覧は開発用Viteの`/e2e/chcheckbox.html`からのみ描画し、本番ルートには含めません。

代表画面の`TimeBlockTasks`では、タスク削除選択に`checked={false}`、`disabled={busy}`、
`aria-label={task.title + "を削除"}`を渡し、onChangeから既存の非同期削除を呼び出します。
チェックは完了状態ではなく削除操作の入口です。保存成功後だけ対象行を除去し、待機中は操作を禁止、失敗時は行とエラーを表示して再試行できます。
この代表画面に加え、CHRON-210で上記4箇所の移行を完了しています。

専用環境で`npm run test:e2e -- e2e/chcheckbox.spec.ts --grep TimeBlocking`を実行すると、
375px / 1280pxのSpace操作・ARIA・行の配置、実API削除と再読込・取得APIによる永続化、
DELETE待機中の未選択表示・操作禁止・重複抑止、500後のエラー表示・再試行を確認できます。
状態一覧も含める場合は`npm run test:e2e -- e2e/chcheckbox.spec.ts`を実行します。

### ToDo一覧の表とスクロール

ToDo一覧はMUIの`TableContainer` / `Table stickyHeader` / `TableHead` / `TableBody`で構成し、
固定4列の見出しは`ToDoTable`内、各タスクの行は`ToDoRow`で定義します。
列幅は内容に応じて決まり、タイトルは残りの幅で折り返します。
一覧の操作ボタンを残して画面の残り高さを表に割り当て、表の内部をスクロールします。
ヘッダーは上端に固定され、必要な横スクロールも表のコンテナ内に収まります。
右側の詳細は一覧と独立してスクロールできます。

今回の配置確認はPC（1280px幅、720px・1000px高さ）を対象とします。
`npm run test:e2e -- e2e/chcheckbox-migration.spec.ts`で一覧・詳細の完了同期と固定ヘッダーの実スクロールを、
`npm run test:e2e -- e2e/chtypography-migration.spec.ts --grep 'ToDo.*1280px'`で文字表示と登録・削除の連携を確認できます。
既存の375pxテスト定義は維持していますが、今回の配置保証には含みません。

Schedulerの通常・終日切替、作成・再読込、選択予定とのチェック同期、SidePanel編集・保存は、
`npm run test:e2e -- e2e/chtypography-migration.spec.ts --grep 'Scheduler.*1280px'`で確認できます。
終日チェックのアクセシブル名は「終日」で、Tabで移動しSpaceで切り替えられます。

### 共通の日付・日時入力 CHDateTimePicker

`CHDateTimePicker`はdefault import、`CHDateTimePickerProps`はnamed type importします。
呼出側でMUIのProviderやDayjsを用意する必要はありません。

```tsx
import { useState } from 'react';
import CHDateTimePicker from './src/components/CHDateTimePicker';

const [start, setStart] = useState<Date | null>(null);
<CHDateTimePicker value={start} onChange={setStart}
    label="開始日時" helperText="ローカル日時で入力" required fullWidth />
```

`value: Date | null`と`onChange: (value: Date | null) => void`は必須の制御型です。
nullは空値、Invalid Dateは解析不能値として通知されます。親は通知値を保持し、
保存時にnullと`Number.isNaN(value.getTime())`を確認してください。
部分入力中は部品が表示を保持し、全セクションの完成時や完成値の消去時に通知します。
親による値の更新にも追従します。同じ時刻のDateを渡す再描画では入力途中を保持します。

| Props | 契約 |
| --- | --- |
| mode | `datetime`（既定）、`date`、`time` |
| onEditComplete | 編集確定時に最新の`Date \| null`を一度通知する。保存可否の判断は利用側で行う |
| autoFocus | マウント時に最初の編集セクションへフォーカスする |
| className / style | 標準ReactのclassName / CSSProperties。入力欄のルートへ適用する |
| label / helperText | ReactNode。ラベル・補助文を入力グループに関連付ける |
| required / disabled / readOnly / error | 必須表示・操作禁止・読取専用・エラー表示。error未指定では解析エラーを内部表示 |
| size / fullWidth | `small` / `medium`（既定）、親幅に合わせる指定 |
| id / name | 入力の識別子・フォーム名。id省略時は自動生成 |
| aria-label / aria-labelledby / aria-describedby | 入力グループの名前・説明。補助文IDは内部で説明に追加 |

日付順・12/24時間表示・操作文言は内部の`date-time-picker-locale.ts`にある
`useDateTimePickerLocale`一か所で決定します。現在は`ja`で日付`YYYY/MM/DD`、時刻は24時間表示です。
利用側にlocaleやformatは公開せず、将来の取得元変更もこの内部hookで行います。
秒・タイムゾーン・任意書式は公開契約に含みません。
MUIの`sx`、`slots`、`slotProps`、非制御の`defaultValue`は公開しません。

ブラウザのローカル日時を内部Dayjsへ変換し、UTC変換やISO文字列化は行いません。
日時モードは値の非表示の秒・ミリ秒を単なる再描画で切り捨てません。
日付のみモードは既存値の時刻を保持し、空値からの入力はローカル午前0時になります。
時刻のみモードは既存値の日付を保持します。空値はnullのまま扱うため、
利用側は編集開始時に日付を含む有効なDateを渡します。24:00専用の入力・元表記保持は行いません。
APIの文字列化は利用側の責務です。Dayjsを持つ既存フォームでは
`value={start?.toDate() ?? null}`、通知時に`next === null ? null : dayjs(next)`として境界で変換します。

`onChange`は編集中の値通知、`onEditComplete`は欄外blur、閉じたPickerでのEnter/Escape、
明示的な選択確定の通知です。キー確定後のblurでは重複通知しません。
Popup内へのフォーカス移動や閉じるだけの操作では確定せず、PopupのEscapeはPopupだけを閉じます。
空・不正値も確定通知されるため、保存時の検証は利用側で行います。

開発用Viteの`/e2e/chdatetimepicker.html`に日時、日付のみ、空、必須、無効、
読取専用、エラー、長い補助文、親からの値変更・再描画と通知値をまとめています。
本番ルートには含めません。[専用ブラウザ環境](../docs/browser-verification.md)で以下を実行します。

```sh
npx tsc -p tsconfig.app.json --noEmit
npm run test:e2e -- e2e/chdatetimepicker.spec.ts
```

型検査は公開Propsの受入・拒否、ブラウザ検証は1280px／Asia/Tokyoの状態とキーボード、
375pxのモバイル選択・表示、America/New_Yorkのローカル値保持を役割別に確認します。

Schedulerの予定作成モーダル（`src/feature/schesuler/hooks/modal.tsx`）では、
通常予定の開始・終了日時に利用します。フォームはDayjsを保持し、各欄との境界でDateへ変換します。
nullとInvalid Dateはフォームへ戻し、保存時の既存検証で拒否します。
各欄はrenderヘルパーの直接呼出しで描画し、親の値・エラー更新時にも入力を保持します。
終日の開始日・終了日はCHDatePickerを利用します。Scheduler外側のLocalizationProviderは不要です。
SidePanelの通常予定はEditableDateTimeText経由で日付・時刻を独立編集し、有効な確定値だけを保存します。
Timeは選択予定のclientIdをkeyとして編集状態を分離し、予定切替で未確定draftを破棄します。
終日予定の日付編集はEditableDateText内のCHDatePickerを利用します。
ToDo登録・詳細のDATETIMEもCHDateTimePickerを利用し、`due-datetime-picker.ts`で
DueDate / DueTimeとローカルDateを変換します。登録は登録操作時、詳細は有効な編集確定時に保存し、
タスク・期日種別の切替で古いdraftが別の保存先へ渡ることを防ぎます。
保存時は既存の`values2event`、`registerEvent`、`toDateTimeString`がローカル日時を
タイムゾーンなしのAPI文字列へ変換し、終日切替は既存の範囲変換を使用します。

```sh
npm run test:e2e -- e2e/chdatetimepicker-migration.spec.ts
```

実APIとH2を起動した専用環境で、1280px／Asia/Tokyoの入力継続、空・不正値の保存拒否と
エラー解除、終日切替、年跨ぎ保存・再読込・取得APIを1ケースで確認します。
375pxではcoarse pointerで配置、フォーカス、入力継続と選択UIを確認します。
終日範囲変換の境界値は`npm test`内の`scheduler-all-day-range.test.ts`で検証します。

## CHDatePicker

ToDo詳細・登録のDATED欄もCHDatePickerを使います。DATETIMEは上記CHDateTimePickerを使います。
`feature/todolist/utils/due-date-picker.ts`でDate / DueDate / API文字列をローカル年月日として変換し、UTCパースを経由しません。
詳細はonChangeでdraftだけを更新し、キーボードは範囲外blurまたは閉じた状態のEnter/Escape、カレンダーはonSelectionConfirmの明示選択で保存します。複数桁入力中の中間日付は保存しません。空欄は編集確定時だけ今日へ補完し、不正値は送信せず、同じ値の選択確定と後続blurでも再保存しません。
ポップアップのEscape・キャンセル・閉じるだけでは選択確定せず、開く前のdraftへ戻します。入力欄のEscapeは編集確定です。
タスク切替では有効な日付draftを切替前のタスクへ一度保存し、空・不正なdraftは破棄します。期日種別切替では古いdraftを破棄し、外部期日変更は表示へ同期します。登録はDATED/DATETIME間で日付を共有し、カレンダー選択だけでは登録せず登録ボタンで保存します。空欄は登録時に今日へ補完、不正な完成値は送信しません。
NONEは日付・時刻ともnull、DATEDは時刻nullを維持します。日付欄の検証表示は共通部品、保存時の補完と種別ごとの変換は呼出側の責務です。
`node --test tests/todo-date-picker.test.ts`で年跨ぎ・うるう日・今日補完・UTCより西での往復を、
`npm run test:e2e -- e2e/chdatepicker-migration.spec.ts e2e/chdropdown-migration.spec.ts e2e/chtypography-migration.spec.ts --grep ToDo`でdraft・空補完・登録競合と既存の保存・再読込を確認します。

`src/components/CHDatePicker` のdefault exportを使う。日付のみを扱い、利用画面でのLocalizationProviderの設置は不要。

```tsx
const [date, setDate] = useState<Date | null>(null);
<CHDatePicker label="開始日" value={date} onChange={setDate} locale="ja" fullWidth />
```

公開型はnamed exportの`CHDatePickerProps`。MUIのProps、Dayjs、`sx`、`slotProps`、形式トークンは公開しない。

| Props | 契約 |
| --- | --- |
| `value`, `onChange` | 必須。`Date \| null`と同型の値変更コールバック |
| `autoFocus` | マウント時に最初の編集セクションへフォーカスする |
| `onSelectionConfirm` | 任意。desktopの日選択・mobileのOKで有効かつ制約内の`Date`を通知する |
| `onEditComplete` | 任意。編集確定時に最新の`Date \| null`を一度通知する |
| `className`, `style` | 標準ReactのclassName/CSSProperties。ラベルと補助文を含む入力欄のルートへ適用する |
| `label`, `helperText` | ReactNode。補助文は親の指定を表示する |
| `error`, `required`, `disabled`, `readOnly` | 状態。外部errorと内部の不正入力を合わせて表示する |
| `size`, `fullWidth` | small / medium（既定medium）、親幅に合わせる指定 |
| `minDate` | Date。時刻を除いたローカル暦日で下限を比較する |
| `locale` | en / ja（既定en）。カレンダーの翻訳も切り替える |
| `dateFormat` | locale / iso（既定locale）。enはMM/DD/YYYY、jaはYYYY/MM/DD、isoはYYYY-MM-DD |
| `id`, `name` | MUI内部の非表示inputへ適用。idはラベルのforとも関連付く |
| `aria-label`, `aria-describedby` | 操作対象のgroupへ適用。説明IDに内部の補助文IDも追加する |

Dateはローカル年月日として読み、元のオブジェクトを変更しない。通知値はローカル日付の午前0時であり、UTC文字列を経由しない。空はnull、不正な完成日付はInvalid Dateとして通知する。完成済みの欄からセクションを消した場合もnullを通知する。入力途中のセクションはMUIのdraftとして保持する。親は通知された値をvalueへ戻し、保存時はnullと`Number.isNaN(value.getTime())`を検査する。親からのvalue変更だけではonChangeは呼ばれない。

入力UIは単一のinputではなくgroup内の複数のspinbuttonで構成される。`aria-invalid`とラベル・補助文の関連付けはgroupに付く。DOMイベント型を公開せず、値だけをonChangeで受け取る。id未指定時は部品内で生成する。

`onChange`は編集中の値通知、`onEditComplete`は保存判断のための編集確定通知。入力欄とカレンダーの外へフォーカスを移すか、カレンダーを閉じた状態でEnter/Escapeを押すと最新値を一度通知する。Escapeも確定として扱う。キー確定直後のblurでは再通知しない。カレンダーへの移動、内部操作、選択やEscapeで閉じて入力欄へ戻る操作では確定しない。空・不正値もそのまま通知するため、保存可否の検証と保存処理は呼出側で行う。未指定の場合は従来のキー操作を維持する。同じtimestampのDateを親が作り直しても入力途中のセクションを保持する。

`onSelectionConfirm`を指定すると、desktopの日セルクリック・Enter/Space、mobileのOKでローカル暦日午前0時を一度通知する。同じ日も明示選択として通知する。mobileの日選択はdraft更新だけで、月・年移動、閉じる、Escape、キャンセル、外側クリックは選択確定しない。未確定で閉じると開く前のdraftへ戻し、閉じる際の一時blurでは編集確定しない。その後の通常編集確定は復元draftを対象とする。選択確定に続くblurは重複通知せず、再び文字編集すれば次の編集確定が可能になる。保存判断とAPI呼び出しは利用側が行う。この通知を指定しない利用は従来の編集・キャンセル契約を維持する。

型契約は`tests/types/chdatepicker.type-test.tsx`をbuildで検査する。開発Vite専用の`/e2e/chdatepicker.html`はProviderを外側に置かない状態一覧。専用環境の起動は[ブラウザ検証手順](../docs/browser-verification.md)に従い、`npm run test:e2e -- e2e/chdatepicker.spec.ts --grep 状態一覧`で値・状態・375px/1280pxの配置・desktop/mobileの主要操作を検証する。通常の検証は`npm run lint`、`npm test`、`npm run build`。

### Scheduler終日開始日・終了日の導入

予定作成モーダルでは終日の開始日・終了日をCHDatePickerで描画する。フォームのstateは既存の`Dayjs | null`を保ち、この境界で`Date | null`へ変換し、通知値をDayjsへ戻す。不正値はInvalid Dateのまま保持し、空値・不正値とも既存validateで送信を抑止する。ラベルは`Start Date` / `End Date`、各欄のエラーはhelperText/errorへ渡し、訂正時はその欄のエラーだけを解除する。終了日のminDateは有効な開始日に限って渡し、開始日より前の終了日は既存validateでも送信を抑止する。終了欄は描画ヘルパーで直接描画し、親更新による再マウントを避けて連続入力のフォーカスを保つ。

通常予定の開始・終了日時はCHDateTimePickerを利用し、Scheduler外側のLocalizationProviderは不要。画面の終日終了日は当日を含む。保存時の`fromInclusiveAllDayRange`が翌日午前0時のexclusive endへ変換し、同日1月15日は`startDate=2026-01-15/endDate=2026-01-16`、15〜17日は`endDate=2026-01-18`となる。共通部品はこの保存変換を担当しない。

専用環境で`npm run test:e2e -- e2e/chdatepicker.spec.ts --grep Scheduler`を実行すると、1280pxの開始日・終了日の連続入力、空/不正/開始日未満の終了日からの訂正・送信抑止、通常/終日切替、実API保存と再読込後の期間、375px/1280pxの既存欄との配置・Tab移動・カレンダー選択とフォーカス復帰を検証する。対象月へカレンダーを移動し、ホストの今日の日付には依存しない。範囲計算の境界例は`npm test`に含まれる`tests/scheduler-all-day-range.test.ts`で確認する。
