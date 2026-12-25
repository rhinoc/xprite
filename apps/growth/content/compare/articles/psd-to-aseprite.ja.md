---
published: 2026-12-25
updated: 2026-12-25
---

# Aseprite で PSD が開けない？無料でオンライン変換して .aseprite に

デスクトップ版 Aseprite は `.psd`・`.psb` の直接読み込みに非対応で、そのままドロップしてもエラーになるか認識されません。Photoshop、Procreate、CLIP STUDIO PAINT のレイヤー付きデータをプラグインなし・手動 PNG 書き出しなしで Aseprite に移すなら、ブラウザの [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) が手軽です。登録不要・無料で PSD/PSB を端末内で読み込み、レイヤー・フォルダ・マスク・スタイル・アニメを保ったまま `.aseprite` で保存できます。サーバーへのアップロードはありません。

用途に合う方法を選びましょう。

- **プラグインなしで PSD/PSB を `.aseprite` に無料変換する：**ブラウザで [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) を開きます。インストール・登録不要で、ファイルは端末外に出ません。
- **デスクトップ版 Aseprite で作業し、`.aseprite` から `.psd` への書き出しも必要：**オープンソース拡張機能 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) を入れるか、PSD 書き出し対応の Novaboard・Resprite を使います。
- **レイヤー不要で 1 枚絵や数フレームだけ使いたい：**元のアプリで PNG または連番 PNG を書き出し、Aseprite に読み込みます。

## Aseprite に PSD を読み込む 4 つの方法を比較

|                            | Xprite                    | aseprite-psd                  | Lua スクリプト          | 手動 PNG              |
| -------------------------- | ------------------------- | ----------------------------- | ----------------------- | --------------------- |
| 価格                       | 🆓 無料                   | 🆓 無料・オープンソース       | 🆓 無料・オープンソース | 🆓 無料               |
| 導入の手間                 | ✅ ブラウザですぐ使える   | ⚠️ デスクトップ版と拡張が必要 | ⚠️ スクリプト配置が必要 | ✅ プラグイン不要     |
| 対応形式                   | ✅ PSD・PSB               | ✅ PSD・PSB                   | ⚠️ 主に 8 bit 基本 PSD  | ❌ 先に PNG 変換が必要 |
| レイヤーとフォルダ         | ✅ フォルダ・描画モード保持 | ✅ フォルダ・不透明度保持     | ⚠️ 基本レイヤーとフォルダ | ❌ 統合される         |
| マスク・効果・調整レイヤー | ✅ 見た目を焼き込んで保持 | ⚠️ 複雑な PS 機能は欠落       | ❌ 多くは無視           | ⚠️ 手動で統合が必要   |
| アニメーション             | ✅ フレーム・ビデオ対応   | ✅ PS フレームアニメ対応      | ❌ 主に静止画           | ⚠️ 連番書き出しが必要 |
| `.aseprite` 保存           | ✅ そのまま保存可能       | ✅ Aseprite 内で保存          | ✅ Aseprite 内で保存    | ✅ 読み込み後に保存   |
| `.psd` への書き出し        | ❌ 未対応                 | ✅ PSD・PSB 書き出し対応      | ⚠️ 別スクリプトが必要   | ❌ 非対応             |

デスクトップ版 Aseprite で拡張を使う場合、`aseprite-psd` は通常のダブルクリックではなく `File → Import → Import PSD/PSB...` と `File → Export → Export PSD/PSB...` から操作します。`import from psd.lua` などの Lua スクリプトは `File → Scripts → Open Scripts Folder` に配置して実行し、主に 8 bit RGB/RGBA の基本レイヤーのみに対応します。

## プラグイン不要：3 ステップで PSD を .aseprite にオンライン変換

Photoshop や Aseprite 拡張を入れなくても、ブラウザだけでレイヤー付き `.aseprite` に変換できます。

1. [Xprite エディター](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)を開き、「ファイル」→「開く…」を選ぶか、`.psd`・`.psb` をウィンドウへドラッグ＆ドロップします。解析は端末ローカルで完結し、アップロードは行われません。
2. レイヤーパネルとタイムラインを確認します。入れ子フォルダ、表示設定、ロック、スライス、19 種類の標準描画モードを保持します。ピクセルマスク、ベクトルマスク、クリッピングマスク、15 種類の主な調整レイヤー、ドロップシャドウや境界線などのレイヤースタイル、Photoshop 独自の 8 描画モードは見た目を保ってピクセルへ焼き込まれ、フレームアニメやビデオタイムラインもフレームへ展開されます。
3. そのまま Xprite でドット絵やアニメを編集するか、「ファイル」→「別名で保存」→「ファイルマネージャー」で標準 `.aseprite` として保存し、デスクトップ版 Aseprite で開きます。

読み込み時の制限は次の 2 点です。

- **非破壊機能はラスタライズされます：**マスク、クリッピング、レイヤースタイル、調整レイヤー、シェイプ、テキストは通常のピクセルレイヤーに変換され、Photoshop の編集可能パラメーターは残りません。
- **サイズとフレームの上限：**1 辺 32,768 ピクセル超、256 レイヤー超、4,096 フレーム超のファイルは開けません。ビデオタイムラインは最大 240 フレームまでサンプリングされます。

書き出した `.aseprite` を手早く確認したり PNG・GIF を出したりするなら、[Aseprite ビューアー](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)も便利です。

## Photoshop・Procreate・CLIP STUDIO PAINT からレイヤーを Aseprite へ移す

他アプリで下描きやパーツ分けをして `.psd` 経由で Aseprite に持っていく流れにも対応します。

- **Photoshop：**`.psd` または `.psb` で保存して Xprite にドロップするだけで `.aseprite` に変換できます。これまで「ファイル → 書き出し → レイヤーをファイルへ書き出し」で PNG を 1 枚ずつ並べていた手間を省けます。ドット絵として清書するなら、先に目標サイズへ縮小しておくと整理しやすくなります。
- **Procreate（iPad）：**「アクション」→「共有」→「PSD」で iPad の「ファイル」に保存し、Safari で Xprite を開いて読み込みます。iPad で継続的に `.aseprite` を編集する比較は [iPad で Aseprite](/compare/aseprite-on-ipad/) をご覧ください。
- **CLIP STUDIO PAINT：**「ファイル」→「別名で保存」で `.psd`・`.psb` を選ぶとレイヤーとフォルダを保てます。ただし CSP のアニメタイムラインは Photoshop のフレームアニメ形式としては書き出されないため、コマ撮りアニメは連番 PNG 書き出しが確実です。

## aseprite-psd・Novaboard・Resprite のほうが向いている場面

Xprite は「PSD/PSB → `.aseprite`」の片道に特化しています。次の用途では別ツールが適しています。

- **`.aseprite` を `.psd` に書き出したい：**Xprite は `.psd` 書き出しに未対応です。Photoshop・Live2D・Spine 向けにレイヤー付き PSD を渡す場合は、双方向対応の [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) 拡張機能、ブラウザ版の [Novaboard](https://marcel0ll.itch.io/novaboard)、またはネイティブアプリの Resprite を使ってください。
- **大量ファイルを一括変換・自動化したい：**数十件の PSD をまとめて処理するパイプラインでは、`aseprite-psd` 付属の CLI と Aseprite スクリプトの組み合わせが高速です。
- **文字や色調補正を何度も作り直したい：**レイアウトやテキストが固まるまでは、Photoshop・Photopea・CLIP STUDIO PAINT 側で仕上げてからドット絵ツールへ移すほうが効率的です。

## よくある質問

### Aseprite は PSD ファイルにネイティブ対応していますか？

いいえ。デスクトップ版 Aseprite は `.ase`・`.aseprite` や PNG・GIF のみ対応しており、内蔵の `.psd` リーダーはありません。Xprite のような PSD 対応ブラウザエディターで `.aseprite` に変換するか、`aseprite-psd` 拡張機能を使います。

### プラグインなしで PSD のレイヤーを Aseprite に読み込めますか？

はい。ブラウザで [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) を開いて `.psd`・`.psb` をドロップし、「ファイル」→「別名で保存」→「ファイルマネージャー」で `.aseprite` を保存すれば、デスクトップ版 Aseprite でレイヤーを保ったまま開けます。

### PSD を読み込むとフォルダ・マスク・スタイル・アニメは残りますか？

はい。入れ子フォルダ、表示状態、スライス、19 種類の標準描画モード、Photoshop のフレームアニメとビデオタイムラインに対応します。マスク、クリッピング、15 種類の調整レイヤー、主なレイヤースタイルは見た目を維持したままピクセルに焼き込まれます。

### Aseprite や Xprite で `.aseprite` を PSD に書き出せますか？

Xprite は現時点で `.psd` 書き出しに未対応です（読み込みは PSD/PSB、書き出しは `.aseprite`・PNG・GIF・APNG・WebP・スプライトシート）。PSD へ書き出す場合はデスクトップ版に `aseprite-psd` 拡張を入れるか、Novaboard・Resprite を使ってください。

### Photoshop の `.ase` ファイルと Aseprite の `.ase` が互換しないのはなぜですか？

拡張子が偶然同じなだけで別形式です。Photoshop の `.ase` は Adobe Swatch Exchange（カラーパレット専用）であり、レイヤー付き画像ではありません。レイヤーごと渡すには `.psd` または `.psb` で保存してください。

### ブラウザで PSD をオンライン変換するとファイルはアップロードされますか？

いいえ。Xprite は PSD の解析と `.aseprite` の生成をすべてブラウザ内の端末ローカルで行い、サーバーには送信しません。

---

今すぐ試すなら [Xprite で PSD を無料変換](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)、書き出した `.aseprite` の確認は [Aseprite ビューアー](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)へ。ブラウザ版の比較は [Aseprite をオンラインで](/compare/aseprite-online/)、互換性の詳細は [Aseprite プロジェクトを編集](/features/aseprite-projects/)をご覧ください。
