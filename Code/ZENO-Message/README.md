# ZENO Message

端末コード方式でデバイス間のメッセージ送受信を行うWebアプリケーション。

## 仕様

- 端末コード方式
- メッセージ保存期間は送信時刻から24時間
- PC・スマートフォン・タブレット対応
- Vercelでホスティング
- Supabaseでデータ保存とリアルタイム通知

## ディレクトリ

- `index.html`: 画面
- `style.css`: デザイン
- `app.js`: ブラウザー側の処理
- `api/`: Vercel Functions
- `database/`: Supabase SQL

## 開発状況

初期UIを作成済み。次の工程でSupabaseのテーブル、端末認証、送受信API、24時間経過データの削除を実装する。

## Vercel設定

GitHubリポジトリをVercelに接続し、Root Directoryを `Code/ZENO-Message` に設定する。