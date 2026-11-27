# Chat Viewer for YouTube Mobile Web

YouTube のモバイル版サイト（m.youtube.com）に、ライブチャットとチャットリプレイを表示するブラウザ拡張機能です。主な対象は Android 版 Firefox です。

Shows YouTube live chat and chat replay on the mobile website (m.youtube.com). Built mainly for Firefox for Android.

> YouTube および Google とは無関係です。データは一切収集しません。YouTube 側の仕様変更で動かなくなる可能性があります。
> Not affiliated with YouTube or Google. Collects no data. May stop working if YouTube changes its website.

## 機能
- ライブ配信・プレミア公開中のライブチャット（ログインしていれば投稿も可能）
- アーカイブのチャットリプレイ（再生位置・シーク・一時停止・再生速度に同期）
- ダークモード／ライトモード、横画面表示
- 設定：自動で開く、ボタンの位置、パネルの高さの上限

## 開発
```bash
npm install
npm run lint                     # web-ext lint
npm test                         # node:test
npx web-ext run --source-dir src -t firefox-android --android-device=<id>
npx web-ext build --source-dir src
```
ビルド工程・外部ライブラリはありません。`src/` がそのまま拡張機能です。

## ライセンス
MIT
