# Phase 1 の事前調査（DOM・SPA 遷移・ライブ判定・テーマ）

- 調査日：2026-11-26
- 環境：Android Emulator（Pixel_9）上の Firefox for Android 160.0.1。ビューポートは 414×851 CSS px、DPR は 2.61。
- 方法：Firefox のリモートデバッグプロトコル（RDP）でタブの JS を評価して確かめた。セレクタは推測で書かず、実際の DOM を見て決めた。

## 1. 視聴ページのレイアウト（縦画面）

| 要素 | セレクタ | 位置（top〜bottom, CSS px） | position |
|---|---|---|---|
| ヘッダー | `#header-bar`（`ytm-mobile-topbar-renderer`） | 0〜48 | fixed |
| プレーヤーの外枠 | `#player-container-id`（`div.player-container`） | 48〜281 | **fixed** |
| プレーヤー本体 | `#player` → `#movie_player` → `video` | 48〜281 | relative / absolute |
| 本文（動画情報・関連動画） | `ytm-watch` / `ytm-single-column-watch-next-results-renderer` | プレーヤーの下 | static |

- `<html>` と `#player-container-id` には `sticky-player` クラスが付いており、縦画面ではページをスクロールしてもプレーヤーは画面上部に固定される。
- **パネルの上端は `#player-container-id` の `getBoundingClientRect().bottom` に合わせる。** 横画面や全画面表示のときの値は、Phase 2 の横画面対応のときに調べる。

## 2. SPA 遷移の検知

関連動画をタップして別の動画に移ったときと、ブラウザの「戻る」を押したときのイベントを記録した（`EventTarget.prototype.dispatchEvent` と `history` をフックして観察）。

関連動画から移ったとき：
```
window   state-navigatestart     （URL はまだ前の動画）
history  pushState               → /watch?v=<新しい ID>
window   state-change
window   state-progress / state-responsereceived
window   state-navigateend       （約4.5秒後。新しい動画の描画が終わったところ）
```
「戻る」を押したとき：`state-navigatestart` → `replaceState` → `popstate` → `state-navigateend` の順だった。

- **m.youtube.com 独自のイベント `state-navigateend` が `window` で発生する。** DOM イベントなので、コンテンツスクリプト（isolated world）からも受け取れる（`detail` は使わない）。
- デスクトップ版の `yt-navigate-finish` は発生しなかった。
- 方針：`state-navigateend` と `popstate` を受け取ったら URL を確かめる。イベント名が変わったときのために、1000ms 間隔の URL ポーリングも併用する（CLAUDE.md 4.4 のとおり 500ms 以上）。

## 3. ライブ判定（F7）

| 情報源 | 通常動画（`WB0gwUnLwc8`） | ライブ配信中（`gFRtAAmiFbE`） | SPA 遷移の後 |
|---|---|---|---|
| `#movie_player.getPlayerResponse().videoDetails` | `isLiveContent:false`、`isLive` なし | `isLive:true`、`isLiveContent:true` | 遷移先の動画の値に更新されていた。`videoId` を含む |
| `#movie_player.getVideoData()` | `isLive:false` | `isLive:true` | 同上（`video_id` を含む） |
| `getPlayerResponse().microformat.playerMicroformatRenderer.liveBroadcastDetails` | なし | `isLiveNow:true` | 同上 |
| `window.ytInitialPlayerResponse` | `null` | `null` | 遷移後は使えない |
| 表示中の文言（「視聴中」など） | — | — | 言語によって変わるので使わない |

- **`#movie_player.getPlayerResponse().videoDetails` を使う。** 中に `videoId` があるので、URL の動画 ID と比べれば古い値が残っていないかを確かめられる。食い違っていたら、少し待ってから取り直す。
- このメソッドはページの MAIN world にしかない。そのため `content_scripts` の `"world": "MAIN"`（Firefox 128 以降、Chrome 111 以降）で小さなブリッジを置き、isolated world とは `CustomEvent`（`detail` は JSON 文字列）でやり取りする。
- 判定の分類（Phase 1）：
  - `isLive === true` → ライブ配信中（プレミア公開中も含む見込み。手動テストで確かめる）
  - `isUpcoming === true` → 配信予定、またはプレミア公開の待機中（チャットが開いている場合があるので iframe を読み込む）
  - `isLiveContent === true` かつ上のどちらでもない → ライブ配信のアーカイブ（チャットリプレイは Phase 3 で対応）
  - `isLiveContent === false` → 通常の動画（チャットなし）
  - 情報が取れない場合 → 不明として iframe を読み込む
- まだ確かめていないこと：プレミア公開の待機中・公開中の値、配信予定の値。手動テストで確認する。
- CLAUDE.md F7 のとおり、ボタンは**すべての視聴ページに出す**。判定結果は、パネル内の表示を切り替えるためだけに使う（通常の動画やアーカイブでは、iframe の代わりに案内文を出す）。

## 4. テーマ（F6）

| 状態 | `<html>` の背景色 | `html[dark]` 属性 | `prefers-color-scheme: dark` |
|---|---|---|---|
| ライト | `rgb(255, 255, 255)` | なし | false |
| ダーク（端末を夜間モードにしてリロード） | `rgb(15, 15, 15)` | **なし** | true |

- m.youtube.com は、デスクトップ版の `html[dark]` 属性を使っていない（`darker-dark-theme` 属性はライトでもダークでも付いている）。
- YouTube の「外観」設定（デバイスのテーマ／ダーク／ライト）によって、OS の設定とページの配色が食い違うこともありうる。
- **`<html>` の算出背景色の明るさで判定する。** 透明で取れない場合は `prefers-color-scheme` で判定する。
- 端末の夜間モードを切り替えても、リロードするまでページの配色は変わらなかった。パネルを開くときと動画が変わったときに判定し直せば足りる。

## 5. 読み込み中のアニメーションと iframe の読み込み（メモリ不足時の問題）

**結論（2026-11-27 更新）：** 原因はメモリ不足だった。エミュレータの RAM を 8GB にすると、回転スピナーがあっても問題なく読み込めた。そのため F5 の仕様どおり回転スピナーを使う（`prefers-reduced-motion` のときは止める）。タイムアウトしても iframe を残す対応は、そのまま続ける。

| 条件（RAM 8GB） | `load` まで |
|---|---|
| パネル＋スピナーのアニメーションなし | 7.8 秒 |
| パネル＋回転スピナー | 2.7 秒、2.8 秒（ページ再読み込み後） |

以下は RAM 4GB（実効値）での最初の調査の記録。

- 症状：パネルに回転スピナー（CSS の無限アニメーション）を出していると、live_chat の iframe の `load` イベントが20秒以上来なかった。親ページの `setInterval` も10秒近く止まった。
- 切り分け（エミュレータ上の Firefox for Android 160 で計測）：

  | 条件 | `load` まで |
  |---|---|
  | 素の iframe（パネルなし） | 11.3 秒 |
  | パネル＋スピナー（`linear` の無限回転） | 20 秒以上来ない（2回とも） |
  | パネル＋スピナー（`steps(8)` で1秒に8回更新） | 2分以上来ない |
  | パネル＋スピナーのアニメーションなし | 9.3 秒、19.3 秒 |

- 原因の推定：Android 版 Firefox では iframe も親ページと同じコンテンツプロセスで動く。描き直しが続くと、重い live_chat の初期化が後回しにされる。ソフトウェア描画のエミュレータで顕著に出ている可能性があり、実機での程度は未確認。
- 当時の対応：読み込み中の表示をアニメーションさせないようにした（上の結論のとおり、後で回転スピナーに戻した）。タイムアウト（20秒）になっても iframe は破棄せず、上にエラー表示と再試行ボタンを重ねる。遅れて読み込みが終われば、エラー表示は自動で消える。
- 補足：エミュレータ（RAM 4GB）はチャットを表示している間、スワップを使い切るほど重くなった（空きメモリ 130MB、sys CPU 268%）。メモリの少ない実機でも同じことが起こりうるので、手動テストで様子を見る。
