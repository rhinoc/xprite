---
published: 2026-10-29
updated: 2027-01-01
---

# Wplace のパレットで地図用の下絵を作る

[Wplace](https://wplace.live/) で 32 × 32 の正方形を塗りつぶすと 1,024 マス。縦横を倍にすると 4,096 マスです。先に描く範囲を決めて、縮小しても残したい線が見えるか確かめてください。

[Xprite の Wplace 用変換ツール](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)で地図の色に合わせると、下絵用の PNG を書き出せます。Xprite は無料のオープンソースエディターで、変換は端末内で行います。

## 地図に描く大きさに縮める

1. [Wplace map を選択済みの変換ツール](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)で PNG、JPEG、WebP のいずれかを開き、「ピクセル化」を選びます。
2. 幅と高さを指定し、「元のサイズを維持」をオフにします。パレットが **Wplace map** になっていることを確認し、プレビューで小さな文字や目の輪郭を見ます。
3. 近い色が同じ色に変わって輪郭が消えたら、「さらに編集」で [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) を開きます。輪郭を一段暗い色で描き直して PNG に書き出します。

## パレットの 63 色とカラーコード

[Wplace map](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) には 2026 年 10 月 25 日時点の描画色が 63 色入っています。透明は含みません。赤は `#ed1c24`、青は `#4093e4` です。

結果の「パレット」タブには、画像で使った色だけが並びます。色見本にマウスを重ねると 16 進数の値が表示されます。地図の変更は自動で反映されないため、描く前に地図側の色も確認してください。

## 左上の 1 マスを基準に置く

Wplace にログインし、[Overlays](https://wplace.live/guides/overlays) から PNG を追加します。指定した位置に画像の左上が来ます。左端に透明な列が 3 列あれば、色のついた部分は指定位置の 3 マス右から始まります。

下絵の不透明度を下げると、すでに描かれたマスが見えます。色で絞り込み、空いたマスを手で塗っていきます。

## よくある質問

### Wplace 用のパレット変換ツールで何ができますか？

画像の色を地図の描画色に置き換えて、見ながら描ける下絵を作れます。

### Wplace 公式のツールですか？

いいえ。Xprite は Wplace と提携していません。パレットも非公式です。

### 元画像を Xprite にアップロードしますか？

いいえ。変換はブラウザー内で済みます。完成した PNG だけを後で Wplace に追加します。

### 写真を地図の色に合わせるには？

[Wplace 用変換ツール](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)でサイズを決め、プレビューを確認して PNG を書き出します。

### PNG はどこで使いますか？

Wplace の [Overlays](https://wplace.live/guides/overlays) で追加し、左上の位置を決めて描画モードで使います。

### 自動で塗ったり `.wplace` を書き出したりできますか？

Xprite からは PNG を書き出し、地図は手で塗ります。共有用の `.wplace` は Wplace 側で書き出せます。

---

[Wplace map パレット変換を開く](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) · [Overlays ガイド（wplace.live）](https://wplace.live/guides/overlays) · [画像をドット絵に](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) · [Xprite とは](/about/)
