---
published: 2026-10-10
updated: 2027-01-01
---

# Piskel 替代工具怎么选？从旧工程接着画

手上有 `.piskel` 文件，想换个编辑器继续改图层，可以用 [Pixelorama](https://pixelorama.org/user_manual/Import) 直接导入。要在手机或 iPad 上接着画，可以先从 Piskel 导出 GIF 或 PNG 精灵表，再用 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) 打开。Xprite 读不了 `.piskel`。

Piskel、Xprite 和 Pixelorama 都免费开源。选哪一个，先看手里的文件和最后要交付的格式。

| 编辑器 | 费用 | 打开 `.piskel` | 读写 `.aseprite` | 动画 |
| --- | --- | --- | --- | --- |
| Piskel | 🆓 免费开源 | ✅ 原生格式 | ❌ 不支持 | ✅ 按帧率预览 |
| Xprite | 🆓 免费开源 | ❌ 先导出图片 | ✅ 支持 | ✅ 每帧单独设时长 |
| Pixelorama | 🆓 免费开源 | ✅ 直接导入 | ✅ 支持 | ✅ 音频图层 |

Piskel 代码采用 Apache-2.0 许可，Xprite 编辑器代码采用 GPL-2.0-only 许可。

## 只想调快慢，在 Piskel 里就能改

在电脑上画一个 8 帧的走路循环，边画边看预览。角色走得太快，把帧率从 10 fps 调到 8 fps，整段动画就从 0.8 秒变成 1 秒。用 Piskel 的帧率滑块就能调好。

如果只想让脚掌着地的那一帧多停一会儿，在 Xprite 里单独改这一帧的时长就行。还可以给待机和走路各加一个标签，分别播放。

上课用的 [Piskel for Kids](https://www.piskelapp.com/faq) 没有广告和社交功能。普通版提供 [Windows、macOS 和 Linux 离线安装包](https://www.piskelapp.com/download)。Xprite 的使用统计见 [隐私说明](/zh-CN/privacy/)。

## 用 GIF、PNG 精灵表还是分层图片？

先在 Piskel 里下载一份 `.piskel` 留底。接下来选一种导出方式。

- **想接着调动画节奏**，导出 GIF。在 Xprite 里点「文件」→「打开...」，每帧都会出现在时间轴上。
- **要保留半透明的影子**，导出 PNG 精灵表。点「文件」→「导入精灵表」，框出一帧的范围。比如一行 8 帧、每帧 16 × 16 像素，整张图是 128 × 16 像素。PNG 里没有帧时长，切完要重新设。
- **要把影子和角色分开改**，导出 ZIP 时勾选「Split by layers」，再到 Xprite 里重建图层。前两种导出方式会把可见图层合在一起。

如果游戏只需要精灵表，用 [GIF 转精灵表](/zh-CN/tools/gif-to-sprite-sheet/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) 就能生成 PNG 和记录帧坐标、时长的 JSON 文件。

## 在手机上改一个像素

[Piskel](https://github.com/piskelapp/piskel#mobiletablets) 不支持手机和平板。在 Xprite 的「单指操作」里选「手指触控板光标」，手指在画面旁边滑动，把准星移到目标上，轻点就能落笔。按住工具栏里的橡皮可以临时擦除，松手就切回原工具。详见 [手指与笔](/zh-CN/help/#手指与笔)。

要接着改 Photoshop 原稿，Xprite 能在本机导入 PSD 和 PSB。也可以把浏览器能解码的视频片段按指定帧率导入，逐帧对照角色的动作。想试试换个方向打光，可以生成法线贴图，在光照预览里移动光源。

如果还想把作品发到绘画社区，[Pixilart](https://www.pixilart.com/features) 的编辑器和画廊在同一个网站，画动画时可以打开洋葱皮对照上一帧。

## 常见问题

### 最好的免费 Piskel 替代工具是哪个？

想直接打开 `.piskel`，选 Pixelorama。想在触屏上改 `.aseprite`，选 Xprite。两款都免费开源。

### Xprite 能打开 `.piskel` 吗？

不能。可以先用 Piskel 导出 GIF 或 PNG 精灵表。

### Piskel 能打开 `.aseprite` 吗？

不能。要在 Piskel 里接着画，可以先从 Aseprite 导出 GIF 或 PNG。

### Piskel 能在 iPad 或手机上用吗？

官方不支持移动端。手机和平板可以用浏览器打开 Xprite。

### Piskel 还在维护吗？

Piskel 由志愿者维护。[官方下载页](https://www.piskelapp.com/download) 说明离线版没有固定更新周期，建议用网页版获取最新修复。

---

[用 Xprite 打开动画](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives)，或先在 [Aseprite 查看器](/zh-CN/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) 里播放工程。另见 [Xprite 介绍](/zh-CN/about/) 和 [在线编辑 Aseprite](/zh-CN/compare/aseprite-online/)。
