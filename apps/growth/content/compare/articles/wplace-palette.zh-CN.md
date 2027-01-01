---
published: 2026-10-29
updated: 2027-01-01
---

# 用 Wplace 调色板把图片转成地图参考图

一张 32 × 32 的图铺满要画 1,024 格。宽高各翻一倍，铺满就得画 4,096 格。准备在 [Wplace](https://wplace.live/) 上画图，可以先定下愿意画多大的范围，再看缩小以后哪些细节还留得住。

打开 [Xprite 的 Wplace 调色板](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)，就能把图里的颜色换成地图上的绘制色，导出 PNG 当参考图。Xprite 免费开源，转换在本机完成。

## 把图片缩到准备画的尺寸

1. 用 [预选了 Wplace map 的转换工具](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) 打开 PNG、JPEG 或 WebP，选「像素化」。
2. 设好宽高，取消「保持原始尺寸」。确认调色板是 **Wplace map**，看看小字的笔画、眼睛和背景还能不能分清。
3. 如果两种相近的颜色换成了同一色，点「继续编辑」，在 [Xprite 编辑器](/?utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) 里给轮廓换个更深的颜色，再导出 PNG。

## 调色板里的 63 种颜色

[Wplace map 预设](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) 收录了 2026 年 10 月 25 日的 63 种绘制色，没把透明算进去。比如红色是 `#ed1c24`，蓝色是 `#4093e4`。

结果窗口里的「调色板」只列出这张图用到的颜色。用鼠标悬停在色块上可以看十六进制色值。预设不会跟着地图实时更新，落笔前再对照一下地图里的颜色。

## 用左上角定位

登录 Wplace，打开 [Overlays](https://wplace.live/guides/overlays)，选择刚才导出的 PNG。定位时点的是图片左上角。比如图案左边有 3 列透明像素，第一列有颜色的像素就会出现在定位点右边 3 格。

摆好以后调低叠加层的不透明度，就能看到下面已经画过的格子。按颜色筛选，逐格补上还缺的部分。

## 常见问题

### Wplace 调色板转换器有什么用？

它把图片里的颜色换成地图调色板里的颜色，方便照着 PNG 逐格画。

### 这是 Wplace 的官方工具吗？

不是。Xprite 与 Wplace 没有隶属或合作关系，调色板由 Xprite 独立整理。

### 转换需要上传原图吗？

不需要。浏览器在本机处理原图。使用叠加层时，再把导出的 PNG 交给 Wplace。

### 怎么把照片转成地图颜色？

打开 [Wplace map 转换工具](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)，选好输出尺寸，检查预览后导出 PNG。

### PNG 在哪里用？

在 Wplace 的 [Overlays](https://wplace.live/guides/overlays) 里添加图片，指定左上角的位置，进入绘制模式后就能对照着画。

### Xprite 能自动画地图或导出 `.wplace` 吗？

不能。Xprite 导出 PNG，地图上的像素要手动画。需要分享 `.wplace` 文件时，在 Wplace 的叠加层里导出。

---

[打开 Wplace map 调色板转换](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) · [Overlays 指南（wplace.live）](https://wplace.live/guides/overlays) · [图片转像素画](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) · [Xprite 是什么](/about/)
