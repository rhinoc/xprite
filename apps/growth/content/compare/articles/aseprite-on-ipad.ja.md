---
published: 2026-10-10
updated: 2027-01-01
---

# iPad で Aseprite のファイルを編集するには

[Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) に公式の iPad 版はありません。Safari で [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) を開き、「ファイル」→「開く...」から `.ase` か `.aseprite` を選ぶと、パソコンで描いた続きから始められます。Xprite は無料でオープンソースです。インストールも登録も不要です。

歩く動きで、足が地面に着くコマをあと 50 ミリ秒だけ長くしたいとします。動きを見せるだけなら GIF で十分です。あとで影のレイヤーを描き直すなら、`.aseprite` も残しておきます。

![example.aseprite を開いた Xprite。下のタイムラインにレイヤーとフレームが並び、オニオンスキンがオンになっている](images/editor-with-aseprite-en.png)

## 読み込んだあとに残るもの

| エディター | Xprite | Pixquare | Resprite | Pixaki Pro |
| --- | --- | --- | --- | --- |
| 料金 | 🆓 無料・オープンソース | 💰 買い切り | 💰 定額制または買い切り | 💰 有料 |
| `.aseprite` の読み込み | ✅ レイヤー、タグ、表示時間 | ✅ 元の形式を選べる | ⚠️ `.resprite` に変換 | ✅ レイヤーとフレーム |
| `.aseprite` への保存 | ✅ 名前を付けて保存 | ✅ 書き出し | ⚠️ コピーを書き出し | ✅ レイヤーとセルを保持 |
| オフライン作業 | ⚠️ 初回はオンラインで開く | ✅ 端末に保存した作品 | ✅ 端末に保存した作品 | ✅ 端末に保存した作品 |
| 端末間の同期 | ⚠️ 手動で保存 | ✅ iCloud | ⚠️ 手動で書き出し `.resprite` | ✅ iCloud |
| Apple Pencil のダブルタップ | ❌ | ✅ | ✅ | ✅ |
| Apple Pencil Pro のスクイーズ | ❌ | ✅ | ✅ | — |

[Pixquare](https://docs.pixquare.art/pixquare-file/create-import) で元の形式を選ぶと、自動保存、自動バックアップ、タイムラプス録画が無効になります。使いたい場合は `.px` に変換し、最後に `.aseprite` で[書き出します](https://docs.pixquare.art/pixquare-file/exporting)。

[Resprite](https://resprite.fengeon.com/docs/files/aseprite) はタグを重なりのないクリップに変換します。繰り返し回数は残りません。歩きと振り向きで 1 コマを共有していたら、読み込み後に境目を確認してください。

[Pixaki Pro](https://pixaki.com/user-guide/export/) では同じ絵を何コマ分表示するか指定できます。10 fps で 3 コマなら 0.3 秒です。QuickTime 動画にも書き出せます。

## Apple Pencil で描いて指で移動する

初期設定では、Apple Pencil で一度描くと、指 1 本でキャンバスを動かせるようになります。最初から指で移動したいときは「環境設定」→「タッチ」で 1 本指の操作を変更します。

![環境設定のタッチページ。1本指の操作が「自動：ペンを使うまでは指で描画」に設定されている](images/touch-settings-en.png)

鉛筆で横線を引くとき、ペン先がマスの境目でぶれると隣の列に点が付くことがあります。「ピクセルパーフェクト」をオンにすると、境目を約 0.25 ピクセル越えたところで描画位置が移ります。

ペンがないときは「指でトラックパッドカーソル」を選びます。絵の横で指を滑らせて照準を合わせ、タップで点を打ちます。線を引くには約 160 ミリ秒押さえてから動かします。

- ツールバーの消しゴムを指で押さえたままペンで消し、指を離すと元のツールに戻ります。
- 2 本指でタップすると取り消し、3 本指ならやり直しです。[ジェスチャー](/ja/help/#指とペン)の触覚フィードバックは端末とブラウザによって異なります。
- [ショートカットツールバー](/ja/help/#ショートカットツールバー)の矢印を 1 回押すと、選択範囲が 1 ピクセル移動します。

![ウィンドウの左端に沿ったショートカットツールバー。矢印ボタンと、下にアイコンを追加表示するボタンがある](images/shortcut-toolbar-en.png)

ペン軸のダブルタップには Pixquare、Resprite、Pixaki が対応しています。Apple Pencil Pro をスクイーズすると、[Pixquare](https://docs.pixquare.art/interface-and-gestures/gestures-and-quick-actions) ではパレットを、[Resprite](https://resprite.fengeon.com/docs/drawing/gesture) では円形メニューを開けます。Xprite にはどちらの設定もありません。

## パソコンに戻して続きを描く

```article-diagram
{
  "kind": "flow",
  "label": "パソコンと iPad の間で 1 つの .aseprite ファイルを使う",
  "steps": [
    {
      "label": "プロジェクトを読み込む",
      "detail": "Safari で Xprite を開いて .aseprite ファイルを読み込みます。レイヤーとフレームも一緒に読み込まれます。"
    },
    {
      "label": "レイヤーとフレームを編集",
      "detail": "iPad で描き続けたり、アニメーションを調整したりします。"
    },
    {
      "label": ".aseprite で保存",
      "detail": "ファイル → 名前を付けて保存 → ファイルマネージャーで、この端末にファイルを保存します。"
    },
    {
      "label": "パソコンにコピーし直す",
      "detail": "いつものエディターで開いて作業を続けます。"
    }
  ]
}
```

「名前を付けて保存」で「ファイルマネージャー」を選びます。保存先を聞かれなかったら、ダウンロードフォルダを確認してください。

![名前を付けて保存ダイアログ。保存先にブラウザとファイルマネージャーが並んでいる](images/save-as-browser-or-files-en.png)

「ブラウザ」に保存すると、同じ iPad の同じブラウザで複数のタブを自動復元できます。サイトデータを消すと作品も[復元用のコピー](/ja/help/#保存と復元)も消えます。

Procreate の下絵は PSD に書き出してから [Aseprite 形式に変換](/ja/compare/psd-to-aseprite/)できます。外出前に[ホーム画面に追加](/ja/help/#デスクトップに追加してオフラインで使う)して一度オンラインで開き、オフラインでも開けるか確かめておくと安心です。

## よくある質問

### Aseprite に iPad 版はありますか？

ありません。iPad では Safari で Xprite を使うか、対応アプリで `.aseprite` を開けます。

### `.aseprite` ファイルがなくても Xprite を使えますか？

はい。新規キャンバスに絵を描き、タイムラインにフレームを追加できます。

### 2 本指タップは Apple Pencil のダブルタップと同じですか？

別の操作です。画面に 2 本の指で同時に触れると取り消しになります。ペン軸を指で 2 回たたいても Xprite では切り替わりません。

---

[プロジェクトをプレビュー](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad)するか、[Safari で編集](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad)できます。動きを見せるなら [GIF に書き出す方法](/tools/viewer/#export-gif)、パソコンで続きを描くなら [ブラウザでの編集方法](/ja/compare/aseprite-online/)を参照してください。
