# Phase 2 の事前調査（横画面・設定・ホスト権限）

- 調査日：2026-11-27
- 環境：Android Emulator（Pixel_9、RAM 8GB）上の Firefox for Android 160.0.1。RDP でタブの JS を評価して確かめた。

## 1. 横画面のレイアウト

| | 縦向き | 横向き |
|---|---|---|
| ビューポート（CSS px） | 414×786 | 875×273（Firefox のツールバーの分だけ高さが少ない） |
| `#header-bar` | `fixed`、0〜48 | `fixed`、0〜48 |
| `#player-container-id` | **`fixed`**、48〜281 | **`absolute`**、48〜444（画面の高さ 273 より大きい） |
| `<html>` のクラス | `sticky-player watch-scroll` | `watch-scroll`（`sticky-player` がない） |
| ページを 300px スクロールしたとき | プレーヤーは固定されたまま | プレーヤーも一緒に上へ流れる（-252〜144） |

- 横向きのプレーヤーは画面の高さに収まらず、固定もされない。プレーヤーの下にパネルを並べる余地はない。
- プレーヤーの横に並べるには、プレーヤーの幅を縮める必要がある。これは「広告やプレーヤー本体の改変」（CLAUDE.md 3.2 でスコープ外）にあたるので、行わない。

### 方針
- 横向き（`innerWidth > innerHeight`）では、パネルを**右側に重ねて表示する**。
  - 上端は `#header-bar` の下端（取れなければ 0）、下端は画面の下端に合わせる。
  - 幅は `clamp(280px, 40vw, 420px)`。プレーヤーの右側の一部（全画面表示ボタンなど）に重なる。パネルを閉じれば操作できる。
  - ページのスクロールはロックしない（プレーヤーを見るにはページのスクロールが必要なため）。パネル内のスクロールが外へ伝わらないよう、`overscroll-behavior: contain` は付けたままにする。
- 全画面表示のときは、これまでどおりボタンもパネルも隠す。

## 2. 設定（`storage.local`）

| キー | 値 | 既定値 | 用途 |
|---|---|---|---|
| `autoOpen` | `true` / `false` | `false` | ライブ配信中（`classifyVideo` が `live`）と判定したら、パネルを自動で開く。同じ動画では1回だけ開き、ユーザーが閉じたら開き直さない |
| `buttonPosition` | `"right"` / `"left"` | `"right"` | フローティングボタンの位置 |
| `maxHeight` | `"full"` / `"50"` / `"40"` | `"full"` | 縦向きのときのパネル高さの上限（画面の高さに対する割合）。`full` はプレーヤーの下から画面の下端まで |

- `maxHeight` が `full` 以外で、上限によってパネルの上端がプレーヤーの下端より下がった場合は、間に本文（動画の説明など）が見えるので、ページのスクロールをロックしない。
- 設定を変えると `storage.onChanged` で、開いているページにもすぐ反映する。

## 3. ホスト権限（Firefox MV3）

- Firefox の MV3 では `host_permissions` をユーザーが取り消せる。許可されていないと、コンテンツスクリプトが m.youtube.com で動かない（CLAUDE.md 4.3）。
- v1 ではバックグラウンドスクリプトを使わないので、インストール直後に案内ページを自動で開くことはできない。
- 方針：オプション画面の先頭に、`permissions.contains({ origins: ["https://m.youtube.com/*"] })` で許可の状態を表示する。許可されていないときは「許可する」ボタンを出し、`permissions.request` で許可を求める（ユーザー操作の中で呼ぶ）。
- Chromium 系ではインストール時に許可されるので、通常は「許可済み」と表示されるだけになる。
- AMO の掲載文と `docs/manual-test.md` にも、許可の手順を書く（Phase 4）。
- 一時的に読み込んだ拡張機能（`web-ext run`）では最初から許可されている。そのため、許可していない状態の確認は、オプション画面で権限をいったん取り消して（`permissions.remove`）行う。

## 4. 確認結果（2026-11-27、エミュレータ）
- Firefox for Android 160 のアドオン詳細 →「Permissions」では、`https://m.youtube.com/*` が「Optional permissions」としてスイッチ付きで表示される。`data_collection_permissions` の宣言は「The developer says this extension doesn't require data collection.」と表示される。
- 権限を OFF にすると、コンテンツスクリプトが動かず、ボタンが出なかった。オプション画面の「Allow access」から `permissions.request` を呼ぶと、Firefox 標準の許可ダイアログが出た。
- 自動で開く設定：ユーザーが×で閉じた動画は `Set` で覚えておき、SPA 遷移でその動画に戻っても開き直さない。最初の実装は直前の1本しか覚えていなかったため、「戻る」で開き直してしまった（修正済み）。
