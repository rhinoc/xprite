---
published: 2026-10-10
updated: 2027-01-01
---

# Piskel の代わりにどのエディターで続きを描くか

手元に `.piskel` があるなら、[Pixelorama](https://pixelorama.org/user_manual/Import) で直接読み込めます。iPad やスマートフォンで続きを描くなら、[Piskel](https://www.piskelapp.com/) から GIF か PNG のスプライトシートを書き出し、[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) で開きます。Xprite は `.piskel` を直接開けません。

Piskel、Xprite、Pixelorama はいずれも無料のオープンソースです。

| エディター | 料金 | `.piskel` の読み込み | `.aseprite` の読み書き | アニメーション |
| --- | --- | --- | --- | --- |
| Piskel | 🆓 無料・オープンソース | ✅ 標準形式 | ❌ 非対応 | ✅ 再生速度の調整 |
| Xprite | 🆓 無料・オープンソース | ❌ 画像に書き出してから | ✅ 対応 | ✅ コマごとに表示時間を設定 |
| Pixelorama | 🆓 無料・オープンソース | ✅ 直接読み込み | ✅ 対応 | ✅ 音声レイヤー |

Piskel のコードは Apache-2.0、Xprite のエディターのコードは GPL-2.0-only です。

## 歩く速さを変えるだけなら Piskel で

8 コマの歩行アニメは 10 fps で 0.8 秒です。Piskel のプレビューを見ながらスライダーを 8 fps に下げると、ちょうど 1 秒になります。

足が地面に着くコマだけ長くしたいなら、Xprite でそのコマの表示時間を変えます。待機と歩行にタグを付けて、別々に再生することもできます。

授業用の [Piskel for Kids](https://www.piskelapp.com/faq) には広告も交流機能もありません。[オフライン版](https://www.piskelapp.com/download)は更新が不定期で、最新の修正はブラウザ版に反映されます。

## GIF とスプライトシートの使い分け

まず Piskel から `.piskel` のコピーをダウンロードします。次に残したいものに合わせて書き出します。

- **再生の間隔**を残すなら GIF を選びます。Xprite の「ファイル」→「開く...」で各コマがタイムラインに並びます。
- **半透明の影**を残すなら PNG のスプライトシートを使います。「ファイル」→「スプライトシートをインポート」で 1 コマ分を囲みます。16 × 16 ピクセルの絵が横に 8 コマなら全体は 128 × 16 です。表示時間は読み込み後に設定します。
- **影と人物を別々に描き直す**なら ZIP の「Split by layers」で分けてから Xprite でレイヤーを組み直します。通常の GIF や 1 枚のシートでは両方が合成されます。

ゲーム用の画像だけなら [GIF からスプライトシートに変換](/ja/tools/gif-to-sprite-sheet/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives)すると、PNG とコマの座標・時間を記録した JSON が手に入ります。

## スマートフォンで 1 ピクセルだけ直す

Xprite の「指でトラックパッドカーソル」を選ぶと、絵の横で指を動かして照準を合わせられます。タップで点を打ち、消しゴムを押さえている間だけ消せます。指を離すと元のツールに戻ります。

Xprite は端末上で PSD と PSB を読み込めます。動きの資料には動画の一部をコマに分けて取り込めます。光の向きは法線マップを生成してプレビューで試せます。

[Pixelorama](https://pixelorama.org/user_manual/installation) で作業を続けるなら `.pxo` で保存します。[v1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2) 以降は `.aseprite` にも書き出せます。作品をギャラリーに投稿するなら、[Pixilart](https://www.pixilart.com/features) で前のコマを透かして描き、そのまま公開できます。

## よくある質問

### Piskel で `.aseprite` ファイルを開けますか？

開けません。Aseprite から GIF か PNG を書き出して読み込みます。

### Piskel に最も近いツールはどれですか？

`.piskel` の続きを描くなら Pixelorama が近い選択肢です。元のプロジェクトを画像に変換せずに開けます。

### Xprite は `.piskel` を開けますか？

開けません。先に Piskel で GIF か PNG のスプライトシートを書き出します。

---

[Xprite でアニメを開く](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) · [ブラウザで Aseprite のファイルを編集する](/ja/compare/aseprite-online/)
