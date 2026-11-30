<p align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="Instagram Profile Downloader">
</p>

<h1 align="center">Instagram Profile Downloader</h1>

<p align="center">
  <a href="https://github.com/tonbiattack/instagram-profile-downloader/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/tonbiattack/instagram-profile-downloader?style=flat-square"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/tonbiattack/instagram-profile-downloader?style=flat-square"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-blue?style=flat-square">
  <img alt="Chrome" src="https://img.shields.io/badge/Chrome-120%2B-4285F4?style=flat-square&logo=googlechrome&logoColor=white">
</p>

<p align="center">ログイン中の Chrome から、Instagram のプロフィール投稿・リールをまとめて保存する拡張機能です。<br>ユーザー名を入れて「ダウンロード開始」を押すだけ。Cookie のエクスポートも外部ツールも要りません。</p>

---

## 特徴

- **かんたん** — プロフィールを開いてボタンを押すだけ。ユーザー名は自動で入力されます
- **全件収集** — グリッドを自動スクロールして投稿・リールを集め、カルーセルは全枚保存
- **動画対応** — リールや動画投稿は `.mp4` で保存
- **一覧も出力** — `manifest.tsv`（表計算向け）と `metadata.jsonl`（キャプション付き）
- **サーバー不要** — タブのログインセッションをそのまま利用。Cookie の読み出し・外部送信なし
- **壊れにくい** — ダウンロードキューは Service Worker が停止しても復元、HTTP 429 は自動リトライ

## インストール

### Release から（推奨）

1. [Releases](https://github.com/tonbiattack/instagram-profile-downloader/releases/latest) から `instagram-profile-downloader-v*.zip` をダウンロード
2. 任意のフォルダ（例: `Documents\instagram-profile-downloader`）に展開
3. Chrome で `chrome://extensions` を開く
4. 右上の「デベロッパー モード」をオン
5. 「パッケージ化されていない拡張機能を読み込む」→ 展開したフォルダ（`manifest.json` がある階層）を選択
6. ツールバーの拡張機能アイコンをピン留め

### ソースから

```powershell
git clone https://github.com/tonbiattack/instagram-profile-downloader.git
```

その後、上の 3〜5 と同じ手順でフォルダを読み込みます。

> Chrome ウェブストアでは配布していません。ストアを経由しないため、更新は Release の zip を展開し直してください。

## 使い方

1. Chrome で Instagram にログインする
2. 保存したいプロフィール（例: `https://www.instagram.com/example_user/`）を開く
3. 拡張機能アイコンを押す（ユーザー名が自動で入ります）
4. 「ダウンロード開始」を押す

投稿の収集が終わると、メディアの取得と保存が始まります。ポップアップに進捗（検出件数・取得件数・完了数）が出ます。
ポップアップは閉じても構いませんが、**対象のタブは開いたまま**にしてください。

### 出力

```text
Downloads/instagram/<ユーザー名>/
  YYYYMMDD_<コード>_00.jpg     … 画像（カルーセルは 01, 02, ...）
  YYYYMMDD_<コード>_00.mp4     … 動画・リール
  manifest.tsv                 … code / date / media_type / items / files
  metadata.jsonl               … 1 行 1 投稿（code, pk, date, caption, files）
```

## 仕組み

1. content script がプロフィールのグリッドをスクロールし、`/p/`・`/reel/` のショートコードを集める
2. ショートコードをメディア ID に変換し、同一オリジンの `GET /api/v1/media/<id>/info/` でメディア URL を取得
3. background が `chrome.downloads` で保存（同時 4、キューは `chrome.storage.local` に退避）
4. 完了時に `manifest.tsv` と `metadata.jsonl` を書き出す

すべて同じタブのオリジン内で完結するため、Cookie の読み出しや外部プロキシは使いません。

## 制限と注意

- **自分のアカウント、または保存が許可されているアカウントにのみ使用してください。** 著作権・利用規約は利用者の責任です
- ハイライト（ストーリーズ）は対象外です。投稿とリールのみです
- 非公開アカウントは、フォロー中でもグリッドが制限されることがあります
- 削除済み・非表示の投稿は取得できません
- 大量の投稿では Instagram 側のレート制限（HTTP 429）にかかることがあります。失敗分はスキップされ、進捗に失敗数として表示されます
- 再実行すると既存ファイルは上書きされます（`conflictAction: overwrite`）
- 保存先は Chrome のダウンロード設定に従います（「ダウンロードごとに保存先を確認」がオンの場合は確認が出ます）

## プライバシー

- 収集・送信するデータはありません。外部サーバー・解析・トラッキングはありません
- 扱うのは、利用者が表示できるメディアとそのメタデータだけです
- 権限は `downloads`（保存）、`storage`（進捗とキューの退避）、`tabs`（対象タブの URL 取得）、`scripting`（content script の再注入）のみです

## 開発

```powershell
node tests/test.js          # 純粋ロジックのテスト
pwsh -File scripts/make-icons.ps1   # アイコン再生成
pwsh -File scripts/release.ps1 -Version 1.0.0   # 配布用 zip
```

構成や方針は [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。変更履歴は [CHANGELOG.md](CHANGELOG.md) です。

## コントリビュート

Issue・PR を歓迎します。バグ報告はテンプレートに沿って、Cookie や個人情報を含めずに投稿してください。

## ライセンス

[MIT](LICENSE) © 2026 tonbiattack
