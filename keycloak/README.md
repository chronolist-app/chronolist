# Keycloak 開発環境

既存のFrontend・Backendとは独立して起動する。アプリの認証経路をKeycloakへ切り替える作業は後続チケットで扱う。
Docker Compose v2だけで利用でき、PythonやホストのJavaは不要。

## Composeで起動・停止する

リポジトリルートで実行する。

```sh
docker compose up -d keycloak
docker compose ps keycloak
```

通常の `docker compose up` では起動しない `identity` profileのサービス。
明示指定するとKeycloakだけが起動し、Backend等に依存しない。
初回のイメージ取得と起動が終わるまで待ち、次のURLを開く。

- Account Console：<http://localhost:8180/realms/chronolist/account/>
- 管理画面：<http://localhost:8180/admin/>
- Discovery：<http://localhost:8180/realms/chronolist/.well-known/openid-configuration>

停止・削除も対象を指定する。他の開発サービスやボリュームには操作しない。

```sh
docker compose stop keycloak
docker compose rm -f keycloak
```

`start-dev --import-realm` と `KC_DB=dev-mem` を使うため、停止すると変更・登録ユーザー・セッションは失われる。
次の起動でJSONから初期状態を読み直す。DBボリュームは作成しない。

## 初期設定とアカウント

共通定義は `realm/chronolist-realm.json`、開発用ユーザーは `dev/chronolist-users-0.json`。
Keycloak標準の分割インポート命名に合わせ、両ファイルを `data/import/` へ個別に読み取り専用でマウントする。
Realmは `chronolist`、Clientは `chronolist-web`（OIDC）。Client認証とStandard flowを有効、
Direct access grants・Implicit flow・Service accountsを無効にする。登録を許可し、メール確認を要求しない。

| 用途 | ユーザー名 | 開発用パスワード | 固定UUID |
|---|---|---|---|
| Realmのサンプル | admin | dev-sample-password | 23100000-0000-4000-8000-000000000001 |
| masterの管理者 | dev-admin | dev-admin-password | 起動時に生成 |

サンプルの `admin` はBackendの `data.sql` のサンプルログインIDに対応する架空ユーザー。
UUIDは後続作業の照合用であり、既存DBへのユーザー紐付けやデータ移行は実施しない。
初回パスワード変更は不要。分割ユーザー定義では `default-roles-chronolist` を明示的に付与し、Account Consoleを利用できるようにする。
上記の値は開発専用であり、実環境の認証情報を入力・保存しない。

Account Consoleでサンプルにログインし、ログアウト後に再アクセスして認証を要求されることを確認する。
ログイン画面の登録から別の架空ユーザー（例：`registration-check`、`registration-check@example.test`）を作り、
ログアウト後にそのユーザーで再ログイン・ログアウトする。

## URL・環境設定を変更する

Composeは次の環境変数を利用する。必要な値だけシェル環境または未追跡の `.env` へ設定する。
既存 `.env` を上書きしない。公開URLと公開ポートは同時に変更する。

Java直接起動でも使う手書きの `.env` は、1行につき1つの `KEY=VALUE` 形式で記述する。
直接起動スクリプトは行末コメントや変数展開に対応していないため、コメントは独立した行に書き、値は直接指定する。
`CHRONOLIST_SLOT` はworktreeの生成設定専用のため、手書きの `.env` には記載しない。
ComposeとJava直接起動のどちらも、シェル環境変数を優先した結果が空文字なら既定値を使う。

```dotenv
# Keycloakの公開ポート
CHRONOLIST_KEYCLOAK_PORT=8180
```

| 変数 | 開発時の既定値 |
|---|---|
| CHRONOLIST_KEYCLOAK_PORT | 8180 |
| CHRONOLIST_KEYCLOAK_BASE_URL | http://localhost:8180 |
| CHRONOLIST_KEYCLOAK_REDIRECT_URI | http://localhost:8080/login/oauth2/code/keycloak |
| CHRONOLIST_KEYCLOAK_CLIENT_SECRET | dev-client-secret |
| CHRONOLIST_KEYCLOAK_ADMIN_USERNAME | dev-admin |
| CHRONOLIST_KEYCLOAK_ADMIN_PASSWORD | dev-admin-password |

Issuerは公開URLに `/realms/chronolist` を付けた値（既定は `http://localhost:8180/realms/chronolist`）。
`KC_HOSTNAME` に公開URLを設定し、コンテナ内部の `http://keycloak:8080` と区別する。
ホストへの公開は常に `127.0.0.1`。複数worktreeでは[worktree手順](../docs/development/worktrees.md)を参照する。
Redirect URIとClient secretはJSON内のKeycloak標準の環境変数展開で解決する。共通JSONには開発値を埋め込まない。
本番初期投入では共通Realmのみを利用し、両変数に本番の値を渡す。開発用ユーザーJSONは投入しない。

環境変数変更後はコンテナを再作成する（`restart` だけでは環境変数は更新されない）。

```sh
docker compose up -d --force-recreate keycloak
```

## 初期状態・再起動の確認

利用中のファイルや環境を変えないよう、隔離した作業用コピーで確認する。
管理画面は確認用であり、初期設定を手動作成する必要はない。

1. `docker compose config --services` が `backend`・`frontend`・`devcontainer` のままであることを確認する。
   `docker compose config keycloak` で固定版・dev-mem・ループバック公開・2つの読取専用マウントを確認する。
2. 起動後、次のコマンドで対象コンテナのマウントだけを確認する。両JSONが `RW=false` であり、DBの永続マウントがないことを確認する。

   ```sh
   docker inspect --format '{{json .Mounts}}' "$(docker compose ps -q keycloak)"
   ```

   PowerShellでは次のように実行する。

   ```powershell
   $keycloakContainer = docker compose ps -q keycloak
   docker inspect --format '{{json .Mounts}}' $keycloakContainer
   ```

3. 管理画面で版 `26.8.4`、Realm・Clientの設定、Redirect URI、サンプルUUIDを確認し、Discoveryの `issuer` を公開URLと照合する。
   上記のログイン・登録・ログアウトを確認する。
4. 管理画面でRealmの表示名だけを一時変更する。JSONの表示名は変更しない。
   Realm JSONの `loginTheme` を `keycloak.v2` に、ユーザーJSONの `lastName` を `RestartCheck` に変更する。
   個別マウントの参照を維持するため、ファイルを削除・置換せず、内容を上書きする。
5. `docker compose restart keycloak` を1回実行する。表示名が `Chronolist` に戻り、登録したユーザーが消え、
   テーマと姓だけがJSONの変更値になり、サンプルUUIDが維持されることを管理画面とAccount Consoleで確認する。
6. 停止して検証用JSONの変更だけを戻し、Git差分を点検する。

## 固定版と公式資料

版の正本は `compose.yaml` のイメージタグ `quay.io/keycloak/keycloak:26.8.4`。
2027-01-01に公式ダウンロードページの同版ZIPとSHA-1リンク、公式Docker手順の同版イメージ、
設定一覧の `dev-mem`、分割インポートと環境変数展開を確認した。

- [配布物・整合性情報](https://www.keycloak.org/downloads.html)
- [公式Docker手順](https://www.keycloak.org/getting-started/getting-started-docker)
- [インポート形式・環境変数展開](https://www.keycloak.org/server/importExport)
- [DBを含む設定一覧](https://www.keycloak.org/server/all-config)

## Java 25で直接起動する

Python 3.10以上と、PATHから実行できるJava 25が必要。Dockerは不要。
リポジトリのルートで次を実行する。シェル環境変数を `.env` より優先し、上の表と同じ既定値を使う。

```sh
python scripts/keycloak-dev.py start
```

初回は `compose.yaml` の固定タグに対応する公式ZIPと公式SHA-1を取得して整合性を検証する。
PC共通キャッシュはWindowsで `%LOCALAPPDATA%/chronolist/keycloak/`、Unix系で
`~/.cache/chronolist/keycloak/`。再起動でも公式チェックサムと保存ZIPを照合するが、
正常なZIPを再取得したり、正常な展開先を再展開したりしない。破損ZIPは再取得し、
検証に失敗した場合は起動しない。初回取得・再検証にはネットワーク接続が必要。

展開先は各worktreeの `.local/keycloak/<version>/`。Git管理対象外であり、
他のworktreeとDB・importファイルを共有しない。Realmとユーザーの2つのJSONは毎回
`data/import/` にそのままコピーする。`start-dev --import-realm` と `KC_DB=dev-mem` を使う。
停止は起動したターミナルでCtrl+C。変更・登録ユーザー・セッションは停止すると消え、
再実行するとJSONの初期状態になる。URL・アカウントと確認項目は上のCompose手順と共通。

Java直接起動で再起動を確認する場合は、上記のJSON変更と管理画面での変更の後、
Ctrl+Cで停止して同じコマンドをもう一度実行する。版、Realm、Client、固定UUID、Issuer、
ログイン・登録・ログアウトと再起動後の初期化を同じように確認する。

同時実行はworktreeとキャッシュの排他ロックで拒否する。強制終了でロックが残った場合は、
対応する起動処理とJavaプロセスが停止したことを確認してから `start.lock` または
キャッシュの `<version>.lock` を削除する。キャッシュを削除する場合も全起動処理を停止する。
配布物を再展開するには停止後に当該worktreeの `.local/keycloak/<version>/` を削除する。

直接起動のJavaは `JAVA_HOME/bin/java` を優先し、未指定時はPATHから選ぶ。
その実行ファイル自体がJava 25であることを確認してから、同じJavaをKeycloakへ渡す。
PATHが25でも `JAVA_HOME` が別バージョンなら停止するため、事前に `JAVA_HOME` を修正する。
再利用前には公式ZIPに含まれる全ファイルの存在を確認し、JARなどが欠けていれば再展開する。
## worktreeとポート変更時のURL

worktreeでは先に `python scripts/worktree-dev.py init --slot N` を実行する。
`CHRONOLIST_KEYCLOAK_PORT` は `40000 + N`、公開URLはworktree専用ホスト名、
Redirect URIはそのworktreeのBackend URLから生成される。Composeでの明示起動と
`python scripts/keycloak-dev.py start` は同じ設定を使う。通常のFE/BE起動には追加されない。
旧形式の生成済み `.env` をComposeで使う前の更新方法は
[worktree手順](../docs/development/worktrees.md)を参照する。

通常の生成管理外環境では、公開URLを指定せずKeycloakポートだけ変更すると
`http://localhost:<指定ポート>` が公開URLになる。Redirect URIを指定しなければ
`CHRONOLIST_API_BASE_URL`（未指定なら `http://localhost:8080`）から導出する。
明示的な `CHRONOLIST_KEYCLOAK_BASE_URL` と `CHRONOLIST_KEYCLOAK_REDIRECT_URI` は優先される。
生成済みworktree設定の直接編集やシェルによる上書きは受け付けない。

Issuerは公開URLに `/realms/chronolist` を付けた値。Docker内の `http://keycloak:8080` は
接続先であり、公開Issuerの代用にはしない。専用ホスト名の名前解決が必要な環境では
hostsを設定する。Backendの名前解決・バックチャネル接続は後続の認証移行で検証する。

生成済みworktreeのCompose起動には `python scripts/worktree-dev.py keycloak-up`、
停止には `python scripts/worktree-dev.py keycloak-stop` を使う。シェルの競合する
`COMPOSE_*` / `CHRONOLIST_*` を除外し、直接起動と同じ検証済み設定を適用する。
冒頭の `docker compose up -d keycloak` は生成管理外の通常環境の手順であり、
シェル環境変数が優先される。worktreeでは専用コマンドを利用する。
