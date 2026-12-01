# Chat Viewer for YouTube Mobile Web

https://addons.mozilla.org/ja/firefox/addon/chatviewer-for-m-youtube/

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

## おまけ
銭ゲバ運営どもの脳が腐っているとしか思えない愚行を矯正するために誠実なる一歩を踏み出すこととした。プラットフォーム提供者への最低限のリスペクトによりこれまでの広告表示へは目を瞑っていたが、15秒3連広告やライブ配信の盛り上がるタイミングでのスキップ不可広告など最近の動向は目に余るものがある。おまけにこの屑共はモバイルブラウザ版のチャット欄を秘匿し、アドオンで対応しようとする者のユーザー体験を低下させている。ついでと言わんばかりにアプリ版はクソみたいなUI改変ばかり繰り返す。

広告を見たくないならBrave使えとほざく馬鹿はPremiumに加入しろとほざく馬鹿と同程度に愚かである。どうやら他者に自分の選択を捻じ曲げられることに慣れ、想像力や好奇心が失われてしまったようだ。どうして馬鹿運営の世界一愚かな判断で俺がブラウザを乗り換えたり無駄な金を払ったりしないといけないんだよ。冷笑するのを止め、自分の手で対抗策を編み出さなければならない。First They Came.

このアドオンはブラウザでm.youtubeを開き、他の広告ブロッカーと併用して使うことを想定している。ブラウザ版でチャットを表示できなくしているのは、明らかに広告ブロッカーを使うユーザーへ喧嘩を売るためである。ここにチャット表示を復活させることで、失われたユーザー体験を回復させる。クソアホ運営の愚行への誠実なる対処にわざわざ貴重な可処分時間を割いてなどいられないので、実装は全てclaudeに任せた。
