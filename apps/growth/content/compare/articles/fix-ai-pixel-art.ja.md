---
published: 2026-10-23
updated: 2027-01-01
---

# AI で作ったドット絵のマス目をそろえる

キャラクターの目を拡大すると、瞳は 8 × 8 ピクセルなのに、隣のマスは幅 7 ピクセル、その隣は 9 ピクセル。画像全体を 8 分の 1 に縮めると、1 マスしかないまぶたの線が途切れることがあります。

マスの並びが見える画像なら、[AI ドット絵の修正ツール](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)で位置を調べ、1 マスを 1 ピクセルに戻せます。写真やイラストなら[画像をドット絵に変換するツール](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)で仕上がりのサイズを決めます。どちらも無料のオープンソースエディター Xprite のツールで、ブラウザー内で動きます。

## ニアレストネイバーで細い線が消える理由

32 × 32 の絵をニアレストネイバー法で 256 × 256 に拡大すると、どのマスも 8 × 8 です。マスの中ならどこから色を拾っても同じなので、元の大きさに戻せます。

端を数列切り落としたり、マスの幅にばらつきがあったりすると、等間隔に色を拾ったときに線の隣の背景を拾うことがあります。[グリッドの復元](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)では、先にマスの間隔と始点を推定してから色を決めます。

## 元画像でマスの大きさを測る

1. [修正ツール](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)で PNG、JPEG、WebP のいずれかを開きます。「ドット絵修復」を選び、「自動グリッド」を有効にしたまま、目や毛先の線を元画像と見比べます。
2. ずれがあれば、横に並ぶ数マスの幅を測ります。5 マスで 40 ピクセルなら幅は 8 です。縦も同様に測り、「自動グリッド」を切って「マスの幅」と「マスの高さ」を入力します。
3. 線がつながったら「色数を制限」を試すか、パレットを選びます。1 マス 1 ピクセルで PNG を書き出すには「元のサイズを維持」をオフにします。
4. 「さらに編集」で [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) を開き、「編集」→「エフェクト」→「ピクセルの整理…」で孤立した点を取り除きます。瞳のハイライトまで消えていないか確認してください。

## 写真からドット絵を作る場合

[画像の変換ツール](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)では PixelOE や Kuwahara 2-Means が使えます。WebGPU 対応端末では「AI 再描画（ローカル）」で XPixel-v5 も動きます。再描画すると顔立ちや輪郭が変わることがあります。

## よくある質問

### 修正に生成 AI を使いますか？

[グリッドの復元](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)は元画像の色を使います。AI 再描画は画像をドット絵に変換するツールで選べます。

### どんな AI ドット絵でも直せますか？

左右の目でマスの大きさが倍も違う絵は、同じグリッドに収まりません。線を手で引き直す箇所が残ります。

### ニアレストネイバーでの縮小と何が違いますか？

ニアレストネイバーは出力サイズから色を拾う位置を決めます。復元では元画像のマスの位置を先に調べます。

### 画像はアップロードされますか？

いいえ。端末内で処理します。

### 結果を Aseprite で開けますか？

はい。PNG をそのまま開くか、[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) で `.aseprite` として保存します。

### 写真をドット絵にするには？

[画像をドット絵に変換するツール](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)でサイズとパレットを選びます。

---

[AI ドット絵を修正](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [エディターを開く](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [画像をドット絵に](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Xprite とは](/about/)
