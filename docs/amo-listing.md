# AMO 掲載情報（Phase 4）

AMO の開発者ハブで入力する内容をまとめる。英語を既定（`default_locale: en`）とし、日本語の掲載文も追加する。

## 基本情報

| 項目 | 値 |
|---|---|
| 名前 | Chat Viewer for YouTube Mobile Web（ja / en 共通。`_locales` の `extName`） |
| アドオン ID | `chatviewer-for-m-youtube@okanoshinri` |
| バージョン | 1.0.0 |
| 対応 | Firefox for Android（主）、Firefox デスクトップ（m.youtube.com を開いた場合のみ動作） |
| ライセンス | MIT License |
| データ収集 | なし（`data_collection_permissions: { required: ["none"] }`） |
| プライバシーポリシー | 不要（データを収集・送信しないため） |
| ソースコードの提出 | 不要（ビルド・圧縮・外部ライブラリなし。CLAUDE.md 3.1 Phase 4） |
| カテゴリ（Android） | Social & Communication |
| カテゴリ（デスクトップ） | Social & Communication |
| タグ | youtube, chat, live, mobile, android |
| サポートサイト | https://github.com/OkanoShinri/chatviewer-for-m-youtube （Issues） |

## 概要（Summary、250 文字以内）

### English
Shows YouTube live chat and chat replay on the mobile website (m.youtube.com), where they are normally hidden. Works with Firefox for Android. Not affiliated with YouTube or Google.

### 日本語
YouTube のモバイル版サイト（m.youtube.com）では表示されないライブチャットとチャットリプレイを表示します。Android 版 Firefox に対応。YouTube・Google 公式とは無関係です。

## 説明（Description）

### English
The mobile version of YouTube (m.youtube.com) does not show the chat for live streams and premieres. This add-on adds a chat button to m.youtube.com watch pages and shows the chat below the player.

Features
- Live chat for live streams and premieres. If you are signed in to YouTube, you can also post messages.
- Chat replay for past live streams and premieres, synced with the video (follows seeking, pausing and playback speed).
- Follows the page's dark / light theme.
- In landscape, the chat is shown on the right and the player fits on the left.
- Options: open the chat automatically for live streams, button position (bottom right / bottom left), maximum chat height.

How it works
The chat is the official YouTube chat page (www.youtube.com/live_chat) loaded in a frame, the same one used by the desktop website. The add-on does not use the YouTube API and does not run any remote code.

Permissions
- Access to m.youtube.com: to add the chat button and panel to watch pages.
- Access to www.youtube.com: to load the chat and to sync chat replay with the video.
- Storage: to save your settings on your device.
If the chat button does not appear, open the add-on's settings and tap "Allow access", or turn on both sites in the add-on's Permissions.

Privacy
This add-on does not collect, store or send any personal data. It makes no network requests other than loading YouTube's own chat page.

Notes
- This add-on is not affiliated with, endorsed by, or sponsored by YouTube or Google. YouTube is a trademark of Google LLC.
- It may stop working if YouTube changes its website.

### 日本語
YouTube のモバイル版サイト（m.youtube.com）では、ライブ配信やプレミア公開のチャット欄が表示されません。このアドオンは、m.youtube.com の視聴ページにチャットのボタンを追加し、プレーヤーの下にチャットを表示します。

主な機能
- ライブ配信・プレミア公開中のライブチャット。YouTube にログインしていれば投稿もできます。
- ライブ配信・プレミア公開のアーカイブのチャットリプレイ。動画の再生位置に合わせて流れます（シーク・一時停止・再生速度の変更にも追従）。
- ページのダークモード／ライトモードに合わせた表示。
- 横画面では、チャットを右側に、プレーヤーを左側に並べて表示。
- 設定：ライブ配信でチャットを自動で開く、ボタンの位置（右下／左下）、チャットの高さの上限。

仕組み
チャットは、PC 版サイトでも使われている YouTube 公式のチャット画面（www.youtube.com/live_chat）をフレームで読み込んで表示しています。YouTube API は使わず、外部のコードも実行しません。

権限について
- m.youtube.com へのアクセス：視聴ページにチャットのボタンとパネルを追加するため。
- www.youtube.com へのアクセス：チャットを読み込み、チャットリプレイを動画に同期させるため。
- ストレージ：設定を端末内に保存するため。
チャットのボタンが出ない場合は、アドオンの設定画面で「アクセスを許可する」を押すか、アドオンの「権限」で 2 つのサイトを両方とも ON にしてください。

プライバシー
個人情報を収集・保存・送信することはありません。YouTube のチャット画面の読み込み以外に、通信は行いません。

ご注意
- このアドオンは YouTube および Google とは無関係であり、公認・提携を受けたものではありません。YouTube は Google LLC の商標です。
- YouTube 側の仕様変更により、動作しなくなる可能性があります。

## スクリーンショット

`docs/screenshots/` に保存（Firefox for Android 160、エミュレータ Pixel 9、1080×2424）。

| ファイル | 内容（キャプション案） |
|---|---|
| `live-light.png` | Live chat on a live stream / ライブ配信のチャット |
| `live-dark.png` | Live chat in dark mode / ダークモード |
| `archive-light.png` | Chat replay synced with the video / 再生位置に同期するチャットリプレイ |
| `archive-dark.png` | Chat replay in dark mode / チャットリプレイ（ダークモード） |

- 画面には、配信のサムネイルと、他のユーザーの名前・アイコン・コメントが写っている。公開前にユーザーが、このまま使うか、ぼかすかを決める。

## 審査担当者へのメモ（Notes to Reviewer）

```
No build step, no minification and no third-party libraries; the submitted files are the source.

How to test:
1. Install on Firefox for Android (or desktop Firefox with responsive design mode) and make sure both host permissions are granted.
2. Open a live stream on https://m.youtube.com/ (e.g. any video from https://m.youtube.com/results?search_query=live&sp=EgJAAQ%253D%253D) and tap the round chat button at the bottom.
3. For chat replay, open a past live stream and play the video; the chat follows the playback position.

Network: the only requests are the iframe of https://www.youtube.com/live_chat or /live_chat_replay. content/chat-frame.js runs inside that iframe only to notify the parent page that the chat has rendered and to relay the playback position (window.postMessage, origins checked on both sides).
```
