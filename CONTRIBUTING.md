# コントリビューション

バグ報告・機能提案・プルリクエストを歓迎します。

## バグ報告

`.github/ISSUE_TEMPLATE/bug_report.yml` から、次を含めてください。

- 再現手順（どのプロフィールで、何を押したか）
- 期待した結果と実際の結果
- Chrome のバージョン、OS
- ポップアップの表示（エラー文があればそのまま）
- 可能なら `chrome://extensions` の「Errors」内容

**個人情報や Cookie の値は貼らないでください。** スクリーンショットに写り込んだアカウント名・アイコンは必要に応じて隠してください。

## 開発

```powershell
git clone https://github.com/tonbiattack/instagram-profile-downloader.git
cd instagram-profile-downloader
node tests/test.js
```

1. `chrome://extensions` → デベロッパーモード → 「パッケージ化されていない拡張機能を読み込む」でこのフォルダを指定
2. 変更したら `chrome://extensions` の更新ボタンで再読み込み

### 構成

| ファイル | 役割 |
| --- | --- |
| `manifest.json` | MV3 マニフェスト |
| `content.js` | グリッド収集・メディア URL 取得・ファイル名生成 |
| `background.js` | ダウンロードキュー・manifest/metadata 出力 |
| `popup.html` / `popup.js` | 開始/停止・進捗表示 |
| `icons/` | アイコン（`scripts/make-icons.ps1` で再生成） |
| `tests/test.js` | 純粋ロジックのテスト（依存なし） |

### 方針

- 依存パッケージを増やさない（ビルド不要の vanilla JS を維持）
- ネットワークは Instagram の同一オリジンのみ。外部サーバーへは送らない
- 新しい権限を追加するときは、README と PR 本文に理由を書く
- 既存の命名・スタイル（2 スペース、セミコロンあり、日本語コメント）に合わせる

### テスト

```powershell
node tests/test.js
```

`decodeShortcode` / `jstDate` / `buildFiles` / `collectCodes` / `readExpectedCount` を検証します。
DOM や `chrome.*` に依存する部分は、実際に Chrome へ読み込んで確認してください。

## プルリクエスト

- 1 PR 1 目的。無関係な整形・リネームを混ぜない
- 変更内容と確認手順を本文に書く
- `node tests/test.js` が通ることを確認する
- 実機確認をした場合は、確認した Chrome のバージョンを書く

## コミットメッセージ

`feat:` / `fix:` / `docs:` / `chore:` / `test:` の接頭辞を使ってください（例: `fix: 429 のリトライ回数を増やす`）。

## ライセンス

コントリビュートした内容は [MIT](LICENSE) で提供されることに同意したものとみなします。
