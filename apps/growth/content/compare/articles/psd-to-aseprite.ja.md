---
published: 2026-12-25
updated: 2027-01-01
---

# レイヤーを残して PSD を Aseprite で開く方法

Aseprite は標準では PSD を開けません。[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) に `.psd` か `.psb` を読み込み、`.aseprite` で保存すると、デスクトップ版の Aseprite で続きを描けます。Xprite は無料のオープンソースエディターです。コードのライセンスは GPL-2.0-only で、変換はブラウザー内で完結します。

たとえば背景と人物を別々に描いた絵を PNG 1 枚に書き出すと、人物だけを動かすには切り抜く手間がかかります。元の PSD を [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) で開けば、人物のレイヤーをそのまま動かせます。

## Aseprite に絵を取り込む 4 つの方法

| | Xprite | aseprite-psd | Lua スクリプト | PNG 書き出し |
| --- | --- | --- | --- | --- |
| 料金 | 🆓 無料・オープンソース | 🆓 無料・オープンソース | 🆓 無料・オープンソース | 🆓 無料 |
| 準備 | ✅ ブラウザーで開く | ⚠️ 拡張機能を追加 | ⚠️ スクリプトを追加 | ✅ 元のアプリで書き出す |
| 入力 | ✅ PSD・PSB | ✅ PSD・PSB | ⚠️ 一部の 8 ビット PSD | ⚠️ PNG に変換 |
| レイヤー | ✅ 入れ子のグループ | ✅ グループ | ⚠️ 基本的なグループ | ❌ 1 枚に統合 |
| アニメーション | ✅ フレームと動画のサンプリング | ✅ フレーム | ❌ 1 フレームのみ | ⚠️ 連番画像 |
| PSD 書き出し | ❌ 不可 | ✅ PSD・PSB | ⚠️ 別のスクリプトが必要 | ❌ 不可 |

Photoshop に戻す予定があれば、双方向に変換できる [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) が便利です。複数のファイルをまとめて処理するコマンドラインツールもあります。[Tin-01 の Lua スクリプト](https://github.com/Tin-01/aseprite-psd-scripts) は、対になるスクリプトが書き出した 8 ビットの RGB・RGBA 画像を読み込むためのものです。

## ブラウザーで .aseprite に変換する

1. [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) の「ファイル」から PSD か PSB を開きます。
2. タイムラインでグループを展開し、人物の表示を切り替えて影や輪郭を確認します。アニメーションならコマごとの表示時間も確認します。
3. 「ファイル」→「名前を付けて保存」→「ファイルマネージャー」で `.aseprite` を保存します。[Aseprite ビューアー](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) でレイヤーの確認や PNG・GIF の書き出しができます。

## 変換後に編集できる範囲

グループの階層、表示状態、ロック、スライスは残ります。乗算やスクリーンなど 19 種類の描画モードは後から変更できます。焼き込み（リニア）など残りの 8 種類は、読み込み時に下の絵と合成した色が残ります。背景を差し替えても色は再計算されません。

レイヤーマスク、ベクトルマスク、クリッピングマスク、対応するレイヤースタイルは画素に反映されます。トーンカーブやレベル補正など 15 種類の調整に対応し、非表示の調整や未対応の調整は読み飛ばします。文字やパス、影の角度を直すには元の PSD が必要です。

キャンバスは一辺 32,768 ピクセル、総画素数 6,400 万までです。グループを含めて最大 256 レイヤーで、ファイル容量と展開後のメモリ使用量にも上限があります。フレームアニメーションは最大 4,096 フレームです。ビデオタイムラインは作業範囲から等間隔に最大 240 フレームを取り出します。

## 作画アプリからの書き出し

Photoshop と CLIP STUDIO PAINT ではレイヤーを残して PSD か PSB で保存します。CLIP STUDIO PAINT のアニメーションをコマごとに渡すなら連番 PNG を使います。

Procreate では「アクション」→「共有」→「PSD」から「ファイル」に保存し、Safari で読み込みます。[iPad での編集方法](/ja/compare/aseprite-on-ipad/)も参照してください。

## よくある質問

### Aseprite だけで PSD を開けますか？

標準機能では開けません。[aseprite-psd](https://github.com/minerva-studio/aseprite-psd) を追加するか、先に変換します。

### 拡張機能なしでレイヤーを取り込めますか？

[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) でレイヤーを残した PSD を開き、`.aseprite` で保存します。

### グループ、マスク、スタイル、アニメーションは残りますか？

グループと各フレームは編集できます。対応するマスクやスタイルは画素に反映されます。

### Aseprite や Xprite から PSD に書き出せますか？

Xprite は読み込み専用です。書き出しにはデスクトップ版 Aseprite の aseprite-psd を使います。

### Photoshop の `.ase` を開けないのはなぜですか？

Adobe Swatch Exchange の `.ase` にはスウォッチが入っています。Aseprite のプロジェクトと拡張子が同じでも、中身が違います。

### 変換時に PSD はアップロードされますか？

いいえ。読み込みも保存も端末内で行います。

---

[Xprite で PSD を開く](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Aseprite ビューアー](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [ブラウザーで使えるエディター](/ja/compare/aseprite-online/) · [Aseprite プロジェクトの編集](/ja/features/aseprite-projects/)
