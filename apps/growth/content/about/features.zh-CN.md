# 功能

在免费开源的浏览器编辑器里绘制像素画、制作动画，或直接打开在线工具查看文件、转换格式和生成游戏图案。

## 绘画与动画

- [绘制像素画](/features/draw-pixel-art/)：用铅笔、油漆桶、渐变和形状工具绘制，配合选区、自定义笔刷、中文文字、对称绘制和平铺预览；内置清理像素、选择性描边、法线光照预览和环境效果。
- [管理图层与颜色](/features/layers-and-colors/)：用图层组织画面，使用 RGB、灰度或索引色。导入调色板，或从图片生成颜色；用色相、亮度和颜色曲线调整画面。
- [制作逐帧动画](/features/frame-animation/)：在时间轴上添加和调整帧，用洋葱皮参考前后画面，用标签分段、关联单元格复用图像。也支持把视频和多张图片批量导入为动画帧。
- [制作瓦片地图](/features/tilemaps/ "瓦片 > 场景")：用瓦片地图图层拼接场景，也可以把瓦片集导出为 PNG。适合制作像素游戏地图和重复使用的场景素材。
- [继续编辑 Aseprite 工程](/features/aseprite-projects/ ".aseprite > .aseprite")：打开 `.ase` 和 `.aseprite` 保留图层、帧和标签，也在本地支持导入 `.psd`/`.psb`，编辑后存回 `.aseprite`。不能运行 Aseprite 脚本和扩展。
- [导出图片与动画](/features/export-images-and-animation/ "作品 > PNG · GIF")：把作品导出为 PNG、JPEG、WebP 图片、PNG 精灵表，或 GIF、APNG、WebP 动画。打开已有图片和动图后，也可以继续修改。

## 工作区与分享

- [在平板和手机上绘画](/features/touch-drawing/)：支持触控、手写笔和触控板光标模式，单指点画不挡像素；长按工具栏其他工具可触发弹簧工具临时切换，配合双指平移缩放、轻点撤销和快捷工具栏。
- [安排工作区](/features/workspace-layout/)：移动、调整大小和停靠面板，保存常用布局。作品可以保存到浏览器或设备文件，添加到主屏幕后也可以离线编辑。
- [录制绘画过程](/features/drawing-process/ "绘画 > GIF")：记录从草稿到完成的绘画过程，支持随时回放，并导出 `.xprite-replay` 回放文件或画布 GIF。
- [分享作品](/features/share-artwork/ "工程 > 链接")：把作品生成分享链接或二维码，对方打开后即可查看和编辑。链接在本地生成，分享过程不需要上传作品文件。

## 在线工具

- [查看 Aseprite 文件](/tools/viewer/ ".aseprite > PNG · GIF")：打开 `.ase` 和 `.aseprite` 工程，查看图层与动画。切换图层可见性后，可以导出当前画面为 PNG，或导出 GIF 动画。
- [GIF 转精灵表](/tools/gif-to-sprite-sheet/ "GIF > PNG")：在本地把 GIF 动画帧排列为 PNG 精灵表，可调布局、间距和边距，并导出 JSON 帧坐标与时长，不上传文件。
- [图片转像素画](/tools/pixelate/ "JPG · PNG > PNG")：把照片和插画转为像素画，或还原被放大的像素网格，可实时预览并使用自定义调色板。支持下载 PNG，或直接在 Xprite 里继续编辑。
- [法线贴图生成器](/tools/normal-map/ "PNG > PNG")：把精灵图或纹理转为切线空间法线贴图，可调形状强度、平滑和手绘光照参数。文件留在本机，可导出 PNG 或在 Xprite 里继续编辑。
- [修复 AI 像素画](/tools/fix-ai-pixel-art/ "AI PNG > PNG")：把模糊或偏格的 AI 像素画吸附回真实像素网格，全程本地处理，可导出 PNG 或在 Xprite 里继续编辑。
- [动物森友会设计转换器](/tools/animal-crossing-qr/ "PNG > QR")：把 PNG 图片或 Aseprite 图块转换为设计二维码，预览图案在岛屿上的效果。也可以打开已有设计二维码或 `.acnl` 文件，查看并导出设计。
- [拼豆图纸生成器](/tools/fuse-beads/ "PNG > PNG · PDF")：选择 MARD、Artkal、Perler 或 Hama 色卡，设置格数，查看逐板图纸和用料数量。可下载 PNG 图纸，或按底板分页的 PDF。
