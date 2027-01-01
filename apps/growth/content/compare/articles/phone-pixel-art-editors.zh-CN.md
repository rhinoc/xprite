---
published: 2027-01-01
updated: 2027-01-01
---

# 手机上画像素画，Xprite、Pixel Studio 和 dotpict 怎么选

在手机上给角色的眼睛点一格高光，手指一落下，整只眼睛都被挡住了。[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors) 的触控板光标能把手指和落笔的位置分开。你可以在画布下方滑动手指，等准星移到眼睛上，再轻点一下。

要把动画带回电脑，可以用 Xprite 打开和保存 `.aseprite` 文件。Xprite 免费开源，手机浏览器里就能用。Pixel Studio 是原生应用，付费版支持 Google Drive 同步。想跟着每日主题画一张、画完就投稿，可以选 dotpict。

## 手机上画完，文件怎么带走

| | Xprite | Pixel Studio | dotpict |
| --- | --- | --- | --- |
| 价格与广告 | 🆓 免费开源，无广告 | 💰 免费版有广告，另有 PRO | 💰 免费版有广告，含内购 |
| 平台 | ✅ 手机浏览器 | ✅ Android、iOS | ✅ Android、iOS |
| 落笔方式 | ✅ 直接画或移动准星 | ✅ 触摸、手写笔 | ✅ 单指光标 |
| 动画 | ✅ 图层、标签、洋葱皮 | ✅ 图层、GIF、精灵表 | ✅ 逐帧动画 |
| 读写 `.aseprite` | ✅ 打开和保存 | ⚠️ 官方标注可读写 | — |
| 换设备 | ⚠️ 手动保存文件 | 💰 PRO 可同步 | ⚠️ 导出作品 |
| 社区 | ❌ 无社区 | ✅ Pixel Network | ✅ 每日主题和投稿 |

## Pixel Studio 的备份和同步有什么区别

Pixel Studio 的 [Android](https://play.google.com/store/apps/details?id=com.PixelStudio&hl=en) 和 [iOS](https://apps.apple.com/us/app/pixel-studio-for-pixel-art/id1404203859?platform=ipad) 版都能做分层动画。[官方格式表](https://github.com/hippogamesunity/PixelStudioHub/wiki/Image-formats) 把 `.aseprite` 列为可读写。[导出时只包含当前动画片段](https://github.com/hippogamesunity/PixelStudioHub/wiki/Aseprite-import-and-export)。

导出的文件再用 Aseprite 打开后，图层、标签和帧时长能否完整保留，我们没有在本机实测。导出是否需要付费，以应用商店提供的版本为准。如果还要用 Pixel Studio 接着画，保留一份 `.psp` 或压缩版 `.psx`。Xprite 打不开这两种工程。

免费版的 [Google Drive 备份](https://github.com/hippogamesunity/PixelStudioHub/wiki/Google-Drive-FAQ) 会把文件传到云端，恢复时可以去网盘手动下载。想让两台设备自动互传，要用 PRO 的 Drive Sync。跨商店使用前，先看 [PRO 和 PRO CROSS 的区别](https://github.com/hippogamesunity/PixelStudioHub/wiki/Cross-platform-PRO)。

## dotpict 的每日主题

[dotpict](https://apps.apple.com/us/app/dotpict/id995653343?platform=ipad) 把题目、作画和投稿放在一起。有的活动还给出调色板和模板。画完可以直接发到社区，看看同一个题目下别人怎么用这几种颜色。

## 在 Xprite 里用手指点画

用 Safari 或 Chrome 打开 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors)，点快捷工具栏上的「触控板光标」。也可以在「编辑」→「首选项」→「触摸」→「单指操作」里选「手指触控板光标」。

![竖屏画布上的十字准星和左侧的触控板光标按钮](images/phone-trackpad-cursor.png)

滑动手指只移动准星，轻点才落笔。想画一条连续的线，先按住稍停一下，再拖动。要擦掉线头，按住工具栏里的橡皮擦，用另一根手指擦，松开就回到刚才的工具。

默认双指轻点撤销，三指轻点重做。双指拖动画布，捏合缩放。选区只差一格时，用快捷工具栏的方向键挪 1 像素。详见 [手指与笔](/zh-CN/help/#手指与笔)。

![触摸首选项里的单指操作、缩放和撤销手势](images/touch-settings.png)

## 把工程带回电脑

Xprite 可以在本机导入 PSD 和 PSB。改完动画，选「文件」→「另存为」→「资源管理器」，把 `.aseprite` 文件传到电脑上，图层和帧就能接着改。

选「浏览器」保存的工程只在这台手机的当前浏览器里。清除网站数据也会删掉这些工程。换设备前先 [另存一份文件](/zh-CN/help/#保存与恢复)。准备 [离线使用](/zh-CN/help/#添加到桌面与离线使用) 时，把 Xprite 添加到主屏幕，联网打开一次。大画布、多图层或长动画可能超出手机的可用内存。

## 常见问题

### 手机上有没有免费无广告的像素画软件？

[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors) 免费开源，无广告、无内购，也不用注册。

### 怎么让手指不挡住要画的像素？

打开「触控板光标」，滑动瞄准，轻点落笔。dotpict 也有单指光标。

### 安卓手机和 iPhone 能读写 `.aseprite` 吗？

可以。Xprite 能打开和保存 `.aseprite` 文件。Pixel Studio 的官方格式表也标明支持读写，导出条件以应用商店提供的版本为准。

### Xprite 能替代 dotpict 或 Pixel Studio 吗？

要在浏览器里画图、改动画或交换 Aseprite 文件，可以用 Xprite。要参加每日主题选 dotpict，需要 Drive 同步或打开 `.psx` 就选 Pixel Studio。

### Xprite 能离线画吗？作品存在哪里？

联网打开一次后可以离线画。浏览器里的工程不会自动同步，选「资源管理器」可以把文件单独存到手机里。

---

[打开 Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors) · [Aseprite 查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors) · [在 iPad 上编辑 Aseprite 工程](/zh-CN/compare/aseprite-on-ipad/) · [触摸和手写笔绘图](/zh-CN/features/touch-drawing/)
