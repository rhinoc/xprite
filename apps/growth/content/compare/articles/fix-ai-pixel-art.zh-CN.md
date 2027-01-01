---
published: 2026-10-23
updated: 2027-01-01
---

# 修复 AI 像素画，先看一格有多大

把角色的眼睛放大看。瞳孔占了 8 × 8 个像素，旁边一格却只有 7 像素宽，再往右又变成了 9 像素。整张图缩小到八分之一，那条本来只有一格宽的眼线就可能断掉。

如果还能看出一行行色块，用 [修复 AI 像素画](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) 找出格子的位置，把每格还原成一个像素。照片和普通插画没有现成的网格，可以用 [图片转像素画](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) 设定成图尺寸。这两套工具都在浏览器里运行，Xprite 免费开源。

## 为什么最近邻缩小会漏掉细线

一张 32 × 32 的图按整数倍放大到 256 × 256，每格正好是 8 × 8。用最近邻缩回去，每次都能取到格子里的颜色。

如果图片被裁掉几列，或者色块宽窄不一，按固定间距取样就可能取到隔壁的背景色。[网格修复工具](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) 会估算格子间距和起点，再从每格里取色。要是同一张脸上左右两只眼睛的格子差了一倍，整张图就很难套用同一套网格。

## 从原图量出格子宽高

1. 在 [修复 AI 像素画](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) 里打开 PNG、JPEG 或 WebP。切到「像素修复」，先用「自动网格」，对照原图看眼睛、发梢和轮廓有没有断线。
2. 如果格子大小不对，找一排连续的色块。比如横向 5 格共 40 像素，平均每格宽 8 像素。再竖着量一次。关掉「自动网格」，填入「图块宽度」和「图块高度」。
3. 轮廓对齐以后再开「限制颜色数」或选调色板。要导出一格一个像素的 PNG，取消「保持原始尺寸」。
4. 点「继续编辑」，在 [Xprite 编辑器](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) 里选「编辑」→「特效」→「清理像素」。去掉孤立像素后，检查眼睛里的单像素高光还在不在。

## 照片和插画怎么处理

[图片转像素画](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) 提供 PixelOE 和 Kuwahara 2-Means 等转换算法。支持 WebGPU 的设备还可以打开「AI 重绘（本地）」，用 XPixel-v5 重画。重绘可能改动五官和轮廓，想保留原来的线条就先试网格修复。

## 常见问题

### 修复 AI 像素画需要调用生成模型吗？

不需要。[网格修复](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) 直接从原图取色。要用 AI 重绘，打开「图片转像素画」。

### 所有 AI 像素画都能修好吗？

不一定。远看像素块分明，放大却找不到重复间距的图，往往得手动补线或重画。

### 这和最近邻缩小有什么区别？

最近邻按输出尺寸选取采样点。网格修复先估算色块的位置，再把每格还原为一个像素。

### 原图会上传吗？

不会。浏览器在本机处理图片。

### 结果能在 Aseprite 里打开吗？

可以。直接打开 PNG，或者在 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) 里另存为 `.aseprite`。

### 什么时候用图片转像素画？

照片、插画需要重新划分像素格时，用 [图片转像素画](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)。已经能看出格子的图，先试网格修复。

---

[修复 AI 像素画](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [打开编辑器](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [图片转像素画](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Xprite 是什么](/about/)
