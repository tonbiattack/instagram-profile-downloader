# Changelog

このプロジェクトの重要な変更を記録します。形式は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/)、
バージョンは [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## [1.0.0] - 2026-11-30

### Added

- プロフィールの投稿・リールを自動収集して保存する MV3 拡張（初回公開）
- グリッドの自動スクロールによる全件収集と、ショートコード→メディア ID 変換
- カルーセル全枚・動画（mp4）の保存、`YYYYMMDD_<コード>_<連番>` のファイル名
- `manifest.tsv` / `metadata.jsonl` の同時出力
- ダウンロードキュー（同時 4、Service Worker 停止後も復元）
- ポップアップでのユーザー名自動入力・開始/停止・進捗表示
- 429 時のリトライ、停止ボタン
- アイコン一式と `scripts/make-icons.ps1`
- `tests/test.js`（純粋ロジックのテスト）

[1.0.0]: https://github.com/tonbiattack/instagram-profile-downloader/releases/tag/v1.0.0
