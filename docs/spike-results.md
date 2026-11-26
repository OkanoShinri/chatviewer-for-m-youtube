# Phase 0 技術検証の結果

## 検証環境
- 実施日：2026-11-26
- 端末：Android Emulator（AVD `Pixel_9`、Android 37.2 beta、x86_64、Google APIs PlayStore イメージ）
- ブラウザ：Firefox for Android 160.0.1（Mozilla の公式配布 `archive.mozilla.org/pub/fenix/releases/` から入手した x86_64 版 APK）
  - UA：`Mozilla/5.0 (Android 17; Mobile; rv:160.0) Gecko/160.0 Firefox/160.0`
- 検証用の拡張機能：`spike/iframe-test/`（MV3。`web-ext run -t firefox-android` で一時的に読み込んだ）
- 対象の配信：`DjdUEyjx8GM`（【LIVE】東京都 新宿 歌舞伎町 24時間 ライブカメラ。チャンネル登録者限定モード）
- 実機（物理端末）での確認はまだ行っていない（「未検証・残課題」を参照）

## 結論
**iframe 方式で実現できる。UA の書き換え（declarativeNetRequest）は不要。**

`https://www.youtube.com/live_chat?v={id}&embed_domain=m.youtube.com` を m.youtube.com の視聴ページに iframe で差し込むと、PC 版と同じライブチャットが表示される。

## 項目別の結果

### 1. iframe でチャットが表示されるか → 表示される
- iframe 内の URL は要求したときのままで、リダイレクトは起きていない（`live_chat?v=…&embed_domain=m.youtube.com` のまま）。
- `yt-live-chat-app` と `yt-live-chat-renderer` が存在する。表示直後のメッセージは62件で、新しいメッセージも流れてくる。
- 「トップチャット」の切り替えメニューと「チャンネル登録者のみモード」の案内も、PC 版と同じように表示される。
- iframe を差し込んでから `load` イベントまで：8.5秒（`base`）、9.6秒（`dark`）。エミュレータ上の値。
  - F5 の「20秒でタイムアウト」は妥当。ただし実機の回線状況によっては、もう少し長くする余地がある。
- iframe 内の UA はモバイル版のまま（書き換えなし）でも、表示は崩れなかった。

### 2. ログイン状態の引き継ぎ・投稿 → 投稿できる
- **追試（ユーザーが実施）：** チャンネルのあるアカウントで、登録者限定ではない配信に iframe から投稿できた。別のセッションで開いたチャット欄にも、その投稿が表示された。

以下は最初の検証での観察。
- Firefox で m.youtube.com にログインした状態で iframe を開くと、入力欄の場所に「チャンネルを作成してチャットに参加」と表示された。
  - これはログイン済みで、YouTube チャンネルを持たないアカウントのときの表示。ログアウト状態なら「ログイン」を促す表示になる。
  - よって、www.youtube.com の Cookie は iframe まで届いている（同一サイトなので、Firefox の Total Cookie Protection による分離も受けない）。
- 最初の検証では、アカウントにチャンネルがなく、配信も登録者限定モードだったため、投稿までは確認できなかった（上記の追試で確認済み）。

### 3. 表示されない・崩れる場合の原因
- `embed_domain` を**付けない**と、Firefox が「Firefox Can't Open This Page（www.youtube.com は他のサイトへの埋め込みを許可していません）」を表示する。
- レスポンスヘッダーを比べた（iframe として要求したときの `Sec-Fetch-Dest: iframe` などを付けて curl で確認）：

  | URL | `X-Frame-Options` |
  |---|---|
  | `live_chat?v={id}&embed_domain=m.youtube.com` | なし |
  | `live_chat?v={id}` | `SAMEORIGIN` |

  - `Sec-Fetch-Dest: iframe` を付けずに要求すると、どちらの URL でも `SAMEORIGIN` が返る。サーバーは「iframe からの要求で、かつ `embed_domain` がある」ときだけ埋め込みを許している。
  - www.youtube.com と m.youtube.com は別オリジンなので、`SAMEORIGIN` だと埋め込めない。**`embed_domain=m.youtube.com` は必須。**
- モバイル UA によるリダイレクトや、表示を妨げる JS エラーは観察されなかった（`frame.js` の `error` リスナーは何も報告していない）。

### 4. 回避策（UA・Client Hints の書き換え）→ 不要
- 1 の方法でそのまま動いたため、`declarativeNetRequest` は使わない。
- したがって、manifest の `permissions` は `["storage"]` だけで足りる（CLAUDE.md 4.3 の方針どおり）。
- 検証用のルールセット（`spike/iframe-test/rules_*.json`）は作ったが、使う必要がなかったので効果は確かめていない。

### 5. `dark_theme=1` が効くか → 効く
- `&dark_theme=1` を付けると、iframe 内の `<html>` に `dark` 属性が付き、チャット全体が暗い配色になった。
- 付けないとライトテーマになる。F6（テーマ追従）は、このパラメータの有無で切り替えられる。

## その他の観察
- iframe を読み込むと、iframe 側から親ページへ `postMessage` が届く（`!_{"h":""}` 形式）。Phase 3（R2：再生位置の同期）の調査で詳しく調べる。
- コンテンツスクリプト（MV3）は、一時的に読み込んだ拡張機能では m.youtube.com と www.youtube.com の iframe 内の両方で動いた。AMO から入れた場合にホスト権限の許可が必要になる点（CLAUDE.md 4.3）は、Phase 2 で確かめる。
- Firefox for Android の `console.log` は logcat に出ない（今回の構成では）。デバッグには `about:debugging` を使うか、ページ上にログを出す。

## 未検証・残課題
- [x] チャットの投稿（ユーザーが確認済み）
- [ ] 物理端末の Firefox for Android での表示確認
- [ ] Vivaldi for Android での表示確認（Phase 1 以降の手動テストで行う）
- [ ] プレミア公開中の動画での表示（Phase 1 の手動テストで行う）

## Phase 1 に向けた方式（2026-11-26 ユーザー承認済み）
- iframe の URL：`https://www.youtube.com/live_chat?v={id}&embed_domain=m.youtube.com`（ダークモードのときは `&dark_theme=1` を付ける）
- `declarativeNetRequest` は使わない
- 読み込み待ちのタイムアウト：20秒（F5 のとおり）
- `data_collection_permissions` に対応していない古い Firefox を lint が警告するため、`strict_min_version` は 142.0 以上にする
