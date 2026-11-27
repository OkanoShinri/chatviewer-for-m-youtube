# Phase 3 の調査：チャットリプレイ（R1〜R3）

- 調査日：2026-11-27
- 方法：
  - PC 版の視聴ページと、そのページが読み込む JS（`ytmainappweb.kevlar_base`）を取得して読んだ。
  - チャットの iframe（`/live_chat_replay`）と、その中で動く JS（`ytmainappweb.live_chat_base`）も同じように読んだ。
  - そのうえで、エミュレータ（Firefox for Android 160）の m.youtube.com で動作を確かめた。
- 確認に使った動画：
  - `3TEs7EN5niM`：ライブ配信のアーカイブ
  - `EUCRNhQlKYc`、`44cICMd3jW4`：プレミア公開済み、チャットリプレイあり
  - `6wXET5p6HyI`：プレミア公開済み、チャット無効
  - `4Gglg08Et8w`：通常の動画

## 1. PC 版の仕組み（親ページ側）

チャット欄のコンポーネント（`ytd-live-chat-frame`）は、次の手順でチャットリプレイを表示している。

1. **iframe の URL を組み立てる。**
   - `liveChatRenderer.isReplay` が true なら、パスは `/live_chat_replay`。false なら `/live_chat`。
   - クエリには `continuation=liveChatRenderer.continuations[0].reloadContinuationData.continuation` を付ける。ダークテーマのときは `dark_theme=true` も付ける。
   - リプレイでは、`playerOffsetMs` に読み込み時点の再生位置（ミリ秒）を付ける。
2. **再生位置を送る。**
   - プレーヤーの `onVideoProgress` イベントのたびに、`postMessage({"yt-player-video-progress": 秒}, 自分の origin)` を iframe に送る。
   - `onStateChange` のたびに `{"yt-player-state-change": 状態}` を送る。広告の開始と終了は `{"yt-player-ad-start": …}` と `{"yt-player-ad-end": true}` で伝える。
3. **送り始めるタイミング。** iframe から `{"yt-iframed-player-progress-relay": {}}` が届いてから送る。リプレイ以外では最初から送る。

## 2. PC 版の仕組み（iframe 側：`/live_chat_replay`）

- `yt-iframed-player-events-relay` 要素が `message` イベントを受け取る。
  - 受け付けるのは `event.origin === location.protocol + "//" + location.host`（つまり `https://www.youtube.com`）のときだけ。フラグ `web_allow_replay_bootstrap_url_params` が有効なら origin を問わないが、ページの設定には含まれておらず、既定値は無効。
  - キーが `yt-player-` で始まるメッセージを `yt-live-player-…` という内部イベントに変える。
- リプレイの処理（`YtLiveChatReplayBehavior`）
  - `yt-live-player-video-progress`：その秒数までのチャットを表示する。手元のバッファより先に飛んだときは、iframe が自分でシーク用の continuation を取り直す。そのためシークにも対応できる。
  - `yt-live-player-state-change`：状態が 2（一時停止）または 3（バッファリング）のときは流れを止め、1（再生中）で再開する。
- 「準備完了」は `window.top.postMessage(…, POST_TO_PARENT_DOMAIN)` で親に送る。`POST_TO_PARENT_DOMAIN` は `https://www.youtube.com/` に固定されているので、m.youtube.com には届かない。ただし、この通知を待たなくても再生位置を送れば動く。
- `live_chat_replay?v={id}` は 400 になる。continuation は必須。`embed_domain=m.youtube.com` を付けると `X-Frame-Options` は付かず、モバイルの UA でも 200 が返る。

## 3. continuation の組み立て

- m.youtube.com の `ytInitialData` には `liveChatRenderer` が含まれない。そのため、PC 版と同じ方法では continuation を取り出せない。
- continuation を分解すると、base64 で包んだ protobuf だった。動画ごとに変わるのは、チャンネル ID と動画 ID の2か所だけ。
  ```
  156074452 {
    3: base64url(
         1 { 5 { 1: チャンネル ID, 2: 動画 ID } }
         3 { 48687757 { 1: 動画 ID } }
         4: 1
         6: 0
       ) を encodeURIComponent したもの
    8: 1
    14 { 1: 4, 3: 2, 4: 0, 5: 0, 6: 0, 7: 0 }
    15: 1
  }
  ```
- チャンネル ID はプレーヤーの `videoDetails.channelId` から取れる。
- `video.js` の `buildReplayContinuation` で組み立てる。上の3本の動画（ライブ配信のアーカイブ2本、プレミア公開1本）で、PC 版の continuation と1文字残らず一致した。単体テストでも確かめている。
- YouTube の内部 API（`youtubei/v1/...`）は呼ばない。continuation を iframe の URL に入れるだけで、チャットの取得と表示は YouTube の iframe が行う。

## 4. 再生位置の中継

- m.youtube.com から iframe へ直接 `postMessage` すると、origin が `https://m.youtube.com` になるので捨てられる（2章）。
- そこで、`www.youtube.com/live_chat_replay*` に MAIN world のコンテンツスクリプト（`replay-relay.js`、`all_frames`）を入れて中継する。
  1. 親（m.youtube.com）は `{"cvmy-replay": {progress, state}}` を `https://www.youtube.com` 宛てに送る。
  2. 中継スクリプトは、`event.origin === "https://m.youtube.com"` かつ `event.source === window.parent` のときだけ受け取る。値を検証し、`{"yt-player-video-progress": 秒}` と `{"yt-player-state-change": 状態}` を自分のウィンドウに送り直す。この origin は `https://www.youtube.com` になる。
- このために `host_permissions` へ `https://www.youtube.com/*` を加えた（CLAUDE.md 4.3 で許されている範囲）。
  - Firefox ではこの権限もユーザーが許可する必要がある。拡張機能を再読み込みしたときに追加された権限は、自動では許可されなかった（エミュレータで確認）。
  - オプション画面の権限チェックの対象に、2つのドメインを両方含めた。
- 親ページ側では、`#movie_player video.html5-main-video` の次のイベントで送る：`timeupdate`、`seeked`、`play`、`playing`、`pause`、`waiting`、`ratechange`。
  - Firefox の `timeupdate` はおよそ 250ms ごとで、PC 版の `onVideoProgress` とほぼ同じ間隔になる。
- **広告：** m.youtube.com では、広告も同じ `video` 要素で再生される。
  - 広告中は `#movie_player` に `ad-showing` クラスが付く。広告中は再生位置を送らず、状態 2（一時停止）だけを送る。
  - 本編が始まると `playing` で状態 1 と再生位置が送られ、チャットが再開する。

## 5. ライブ／アーカイブの判定（R3）

| 動画 | `isLive` | `isLiveContent` | `microformat…liveBroadcastDetails` | PC 版の `liveChatRenderer` |
|---|---|---|---|---|
| ライブ配信中 | true | true | あり（`isLiveNow: true`） | あり（`isReplay` なし） |
| ライブ配信のアーカイブ | false | true | あり | あり（`isReplay: true`） |
| プレミア公開済み（チャットあり） | false | **false** | あり | あり（`isReplay: true`） |
| プレミア公開済み（チャット無効） | false | false | あり | なし |
| 通常の動画 | false | false | **なし** | なし |

- プレミア公開済みの動画は `isLiveContent` が false なので、`liveBroadcastDetails` の有無で判定する。この値は m.youtube.com の `getPlayerResponse()` にも含まれ、SPA 遷移の後でも取れた。
- 判定（`classifyVideo`）
  - `live`：`isLive`、または `liveBroadcastDetails.isLiveNow`
  - `upcoming`：`isUpcoming`
  - `archive`：`isLiveContent`、または `liveBroadcastDetails` がある
  - `none`：上のどれにも当てはまらない
- チャットが無効なアーカイブやプレミア公開は、m.youtube.com 側の情報では見分けられない。リプレイの iframe を読み込むと、YouTube 側のメッセージ（「このライブ ストリームではチャットは無効です。」）が iframe の中に出る（curl で確認）。
- プレミア公開中（`isLiveNow: true`）は、ライブチャット（`/live_chat?v=`）として扱う。エミュレータではまだ確かめていない。

## 6. エミュレータでの確認結果（2026-11-27）

| 確認したこと | 結果 |
|---|---|
| ライブ配信のアーカイブで再生 | 再生位置 547 秒でチャットの最後の時刻は 9:07、660 秒で 11:03 になり、再生位置に合わせて流れた |
| 前方へのシーク（30:00） | 6 秒後にチャットの最後の時刻が 30:08 になった |
| 後方へのシーク（5:00） | チャットが 5:58 付近に戻った |
| 一時停止 | 10 秒待っても、チャットは 5:59 のまま増えなかった |
| 2 倍速 | 再生位置 481 秒でチャットは 8:01（約 480 秒） |
| プレミア公開のアーカイブ（`EUCRNhQlKYc`） | 56 秒で 0:57、67 秒で 1:05 |
| SPA 遷移でプレミア公開の動画（`44cICMd3jW4`）へ移動 | パネルを開いたまま iframe が差し替わり、76 秒で 1:14 になった |
| ライブ配信（自動で開く） | これまでどおり `/live_chat` が表示された |

### 確認中に見つけた問題
- **拡張機能の更新時にパネルが重なる：** Firefox は、拡張機能のインストール・更新時に、開いているタブへもコンテンツスクリプトを入れ直す。前のインスタンスが作ったパネルが iframe ごと残り、同じタブにパネルが 6 つ重なっていた。`main.js` の起動時に、残っているボタン・パネル・スクロールのロックを片付けるようにした。
- **中継スクリプトが動かない：** `https://www.youtube.com/*` が許可されていないと、中継スクリプトが動かず、チャットが冒頭のまま止まる。オプション画面で2つのドメインをまとめて案内する。

## 7. Phase 4 前のテストで見つけた問題と対応（2026-11-27）

| 問題 | 原因 | 対応 |
|---|---|---|
| 拡張機能を短い間隔で何度も更新すると、パネルとボタンが 2 つずつ残る | 前のインスタンスの非同期処理（設定の読み込み、`detectChat`）が、新しいインスタンスの片付けの後に終わり、パネルを作り直していた | `<html>` の `data-cvmy-owner` 属性に最後に起動したインスタンスの ID を書き、持ち主でなくなったインスタンスは UI を片付けて監視も止める（`main.js`、`ChatUi.retire()`）。5 回続けて更新しても 1 つだけになった |
| 再生位置の同期が途中で止まることがあった | `video` 要素に直接付けたリスナーが、プレーヤーの差し替えで外れていた見込み | `document` のキャプチャで `timeupdate` などを受け、イベントのたびに現在の `video` 要素を探し直す |
| 広告の再生時間がチャットの開始位置に使われた | 広告も同じ `video` 要素で再生される | `#movie_player.ad-showing` の間は再生位置を送らず、一時停止として扱う |
| 拡張機能の更新後、前のバージョンの MAIN world スクリプトが古い形式で応答した | MAIN world のスクリプトは更新後もページに残る | 応答に版番号（`v: 2`）を付け、合わない応答は無視する |
| チャットが表示されているのに、読み込み中の表示が 20 秒以上消えず、エラー表示になることがあった | iframe の `load` イベントは、チャット内の画像などをすべて読み終えるまで来ない。エミュレータでは DOMContentLoaded が 24.7 秒、load が 26.2 秒だった | iframe 内のスクリプト（`chat-frame.js`、旧 `replay-relay.js`）が、`yt-live-chat-renderer`（通常のチャット欄）または `yt-live-chat-message-renderer`（「チャットは無効です」などの表示）の描画を確かめて、親に `cvmy-frame-ready` を送る。親は、これと `load` の早いほうで読み込み中の表示を消す。`www.youtube.com` の権限がないときは `load` だけで動く |

- 補足：エミュレータの起動直後は、Play ストアの更新や `dex2oat` が CPU を使い切っており、ページの読み込みがふだんより大幅に遅かった。上の読み込み時間の問題は、この状態で見つかった。実機の遅い回線でも起こりうる。
