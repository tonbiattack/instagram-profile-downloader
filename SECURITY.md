# セキュリティポリシー

## 報告方法

脆弱性（権限の過剰取得、外部送信、XSS など）を見つけた場合は、
公開 Issue ではなく GitHub の Security タブ →
[Report a vulnerability](https://github.com/tonbiattack/instagram-profile-downloader/security/advisories/new)
から非公開で連絡してください。

## この拡張が扱うデータ

- Instagram のページ上でのみ動作し、Cookie を読み出したり外部へ送信したりしません
- 保存するのは、利用者が表示できるメディアと、そのメタデータ（ファイル名・キャプション）だけです
- 外部サーバー・解析・トラッキングはありません

## 対象

最新の Release（master ブランチ）を対象とします。
