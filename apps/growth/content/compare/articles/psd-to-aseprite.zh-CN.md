---
published: 2026-12-25
updated: 2027-01-01
---

# 把分层 PSD 转成 Aseprite 工程

桌面版 Aseprite 不能直接打开 PSD。把 `.psd` 或 `.psb` 拖进 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)，再另存为 `.aseprite`，就能在 Aseprite 里接着画。Xprite 免费开源，编辑器代码采用 GPL-2.0-only 许可。转换在浏览器本地完成。

比如人物和背景各占一层。导出一张 PNG，两层就合在一起了。用 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) 打开分层稿，还能单独移动人物。不过，人物脚下的投影会变成像素，想改投影角度得回到原稿。

## 四种导入方法

| | Xprite | aseprite-psd | Lua 脚本 | 导出 PNG |
| --- | --- | --- | --- | --- |
| 价格 | 🆓 免费开源 | 🆓 免费开源 | 🆓 免费开源 | 🆓 免费 |
| 使用方式 | ✅ 浏览器 | ⚠️ 安装扩展 | ⚠️ 安装脚本 | ✅ 原软件导出 |
| 源文件 | ✅ PSD、PSB | ✅ PSD、PSB | ⚠️ 部分 8 位 PSD | ⚠️ 先转成 PNG |
| 图层 | ✅ 支持嵌套分组 | ✅ 支持分组 | ⚠️ 支持基本分组 | ❌ 单张图会合并图层 |
| 动画 | ✅ 帧动画、视频采样 | ✅ 帧动画 | ❌ 单帧 | ⚠️ 导出序列帧 |
| 导出 PSD | ❌ 不支持 | ✅ PSD、PSB | ⚠️ 另用导出脚本 | ❌ 不支持 |

经常要把分层稿交回 Photoshop，可以装 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd)。它能双向转换，也提供命令行工具，适合批量处理。[Tin-01 的 Lua 导入脚本](https://github.com/Tin-01/aseprite-psd-scripts) 主要用来读回配套脚本导出的 RGB 或 RGBA 文件。

## 在浏览器里另存为 `.aseprite`

1. 在 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) 里点「文件」→「打开…」，选中 PSD 或 PSB。
2. 在时间轴里展开图层组，开关人物层，看看投影和描边有没有跟着变化。有动画的话，再逐帧检查位置和时长。
3. 点「文件」→「另存为」→「资源管理器」，保存 `.aseprite` 文件。也可以用 [Aseprite 查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) 检查图层或导出 PNG、GIF。

## 哪些内容还能改

Xprite 会保留嵌套分组、可见性、锁定状态和切片。正片叠底、滤色等 19 种混合模式还能切换。线性加深等另外 8 种模式会先跟下方图层混合，再把结果写进像素。换掉背景后，这些颜色不会重新计算。

像素蒙版、矢量蒙版、剪贴蒙版和部分图层样式也会作用到像素上。Xprite 能处理曲线、色阶等 15 种调整图层，跳过隐藏或不支持的调整层。要改文字、路径或曲线，记得保留原稿。

画布宽高各不能超过 32,768 像素，总计最多 6,400 万像素。比如 10,000 × 10,000 的画布，宽高都在限制内，总像素却有 1 亿。图层和组加起来最多 256 层，文件大小和解码后的内存占用也有限制。

Photoshop 帧动画最多导入 4,096 帧。视频时间轴另算，Xprite 会在工作区间内均匀采样，最多取 240 帧。

## 从其他软件导出分层稿

Photoshop 和 Clip Studio Paint 都可以另存为 PSD 或 PSB。需要保留 Clip Studio Paint 动画的每一帧时，可以导出带连续编号的 PNG 序列。

在 iPad 上，打开 Procreate 的「操作」→「分享」→「PSD」，存到「文件」，再用 Safari 里的 Xprite 打开。后续操作见 [在 iPad 上编辑 Aseprite 工程](/zh-CN/compare/aseprite-on-ipad/)。

## 常见问题

### Aseprite 能直接打开 PSD 吗？

不能。可以先转成 `.aseprite`，或者装 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) 扩展。

### 怎么免装插件导入 PSD 图层？

用 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) 打开分层 PSD，另存为 `.aseprite`，再到桌面版打开。

### 分组、蒙版、样式和帧动画能保留吗？

图层组和动画帧可以继续编辑。支持的蒙版和样式只保留渲染结果。

### 能把 `.aseprite` 导出成 PSD 吗？

Xprite 只能导入 PSD 和 PSB。要导出，在桌面版 Aseprite 里用 aseprite-psd 扩展。

### 为什么 Photoshop 导出的 `.ase` 在 Aseprite 里打不开？

Adobe Swatch Exchange 用 `.ase` 保存色板。Aseprite 用同一个后缀保存绘画工程，两种文件的内容不同。

### 转换时会上传原稿吗？

不会。浏览器在本机读取原稿并生成新文件。

---

[用 Xprite 打开 PSD](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Aseprite 查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [在线编辑 Aseprite](/zh-CN/compare/aseprite-online/) · [Aseprite 工程格式](/zh-CN/features/aseprite-projects/)
