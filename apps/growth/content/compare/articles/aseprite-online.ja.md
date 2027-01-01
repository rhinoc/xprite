---
published: 2026-10-10
updated: 2027-01-01
---

# ブラウザで Aseprite のファイルを編集するには

[Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) に公式のブラウザ版はありません。レイヤーやフレームの表示時間を変えるなら、Xprite と Pixelorama が使えます。どちらも無料のオープンソースで、`.aseprite` に書き出せます。再生だけなら [Xprite ビューアー](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)にファイルをドロップします。

| エディター | 料金 | `.aseprite` の読み込み | 書き出しの例 |
| --- | --- | --- | --- |
| Xprite | 🆓 無料・オープンソース | ✅ レイヤー、タグ、タイルマップ | ✅ `.aseprite`、GIF、APNG |
| Pixelorama | 🆓 無料・オープンソース | ⚠️ グレースケールは RGBA に変換 | ✅ `.aseprite`、GIF、スプライトシート |
| Novaboard | 🆓 無料 | ✅ 対応 | ✅ MP4、GIF、JSON アトラス |
| Manabit | 🆓 無料プランあり | ✅ 対応 | ✅ PNG、GIF、連番を並べた画像 |

Manabit で[プロジェクトを保存する](https://manabit.app/docs/features/available-for-free/)にはログインが必要です。Xprite ではアカウントなしで端末に保存できます。

## 歩くところだけ GIF にする

待機、歩行、ジャンプのタグがあるファイルから、歩行だけを見せたいとします。ほかのコマを削る必要はありません。

1. [ビューアー](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)で `.ase` または `.aseprite` を開きます。
2. 「アニメーションの範囲」で歩行タグを選び、最後のコマから最初のコマへのつながりを確認します。
3. 「エクスポート…」→「アニメーションをエクスポート（.gif）」を選びます。静止画なら一時停止して「現在のフレームをエクスポート（.png）」を選びます。

![旧版のビューアーで GIF と PNG の書き出し項目を表示したファイルメニュー](images/viewer-file-menu-en.png)

ビューアーで背景を非表示にすると、書き出した画像からも背景が消えます。「このファイルを Xprite で編集」で開くのは元のファイルなので、背景レイヤーは残っています。

## レイヤーを残して保存する

Xprite は登録なしで使えます。レイヤーグループやタイルマップ、タグも読み込めます。足がすぐに浮いてしまうなら、接地したコマだけ表示時間を 80 ミリ秒から 120 ミリ秒に延ばせます。

![example.aseprite を開いた Xprite。下のタイムラインにレイヤーとフレームが並び、オニオンスキンがオンになっている](images/editor-with-aseprite-en.png)

「ファイル」→「名前を付けて保存」→「ファイルマネージャー」で `.aseprite` を保存します。このファイルを渡せば、相手も Aseprite でレイヤーごとに描き直せます。

![名前を付けて保存ダイアログ。保存先にブラウザとファイルマネージャーが並んでいる](images/save-as-browser-or-files-en.png)

「ブラウザ」に保存した作品は、同じ端末の同じブラウザで複数のタブを自動復元できます。サイトデータを消すと復元用のコピーも消えます。端末を変える前にファイルを保存してください。

上限は縦横それぞれ 32,768 ピクセル、4,096 フレーム、256 レイヤーです。Aseprite の[スクリプトや拡張機能、コマンドライン書き出し](https://www.aseprite.org/docs/)にはデスクトップ版が必要です。

## エディターを変えると何が変わるか

[Pixelorama](https://pixelorama.org/user_manual/installation) は [v1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2) から `.aseprite` に書き出せます。[読み込み](https://pixelorama.org/user_manual/Import)時にスライスは除外され、グレースケールは RGBA に変わります。足音に合わせて動きを調整するなら、音声を別レイヤーに置けます。

[Novaboard](https://marcel0ll.itch.io/novaboard) は ORA と GAL を開いて MP4 に書き出せます。[Manabit](https://manabit.app/docs/features/advanced-exports/) ではコマを 1 枚の PNG に並べられます。

Xprite は端末上で PSD と PSB を読み込みます。ブラウザで再生できる MP4、MOV、WebM は区間、サイズ、フレームレートを選んで取り込めます。音声は入りません。

光の向きを変えてみるには法線マップを生成し、ライティングプレビューで原画と法線のレイヤーを選びます。ポインターを動かすと光源も移動します。

## よくある質問

### Aseprite に公式のブラウザ版はありますか？

ありません。公式サイトで配布しているのは Windows、macOS、Ubuntu 版です。

### `.ase` と `.aseprite` に違いはありますか？

同じ形式です。Xprite はどちらの拡張子でも開けます。

### ブラウザで開いたファイルはアップロードされますか？

Xprite ビューアーは端末内で処理し、ファイルを送信しません。「ブラウザ」に保存した作品もその端末に残ります。

---

[ビューアー](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)で [GIF を書き出す](/tools/viewer/#export-gif)か、[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) で編集できます。関連記事は [PSD から Aseprite への変換](/ja/compare/psd-to-aseprite/)と [iPad での編集](/ja/compare/aseprite-on-ipad/)です。
