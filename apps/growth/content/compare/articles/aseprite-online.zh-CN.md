---
published: 2026-10-10
updated: 2027-01-01
---

# 怎么在浏览器里编辑 Aseprite 文件？

[Aseprite 官方](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) 没有网页版。只看动画，直接把 `.aseprite` 文件拖进 [Xprite 查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)。要改图层和帧，可以用 Xprite 或 Pixelorama。两款编辑器都免费开源，都能导出 `.aseprite`。

| 浏览器编辑器 | 费用 | 打开 `.aseprite` | 导出示例 |
| --- | --- | --- | --- |
| Xprite | 🆓 免费开源 | ✅ 图层、标签、瓦片地图 | ✅ `.aseprite`、GIF、APNG、精灵表 |
| Pixelorama | 🆓 免费开源 | ⚠️ 灰度转成 RGBA | ✅ `.aseprite`、GIF、精灵表 |
| Novaboard | 🆓 免费 | ✅ 支持 | ✅ MP4、GIF、JSON 图集 |
| Manabit | 🆓 有免费版 | ✅ 支持 | ✅ PNG、GIF、动画条 |

在 Manabit 里 [保存工程](https://manabit.app/docs/features/available-for-free/) 需要登录。用 Xprite 保存到本机无需账号。

## 只导出「走路」这一段

假设一个文件里有「待机」「走路」「跳跃」三个标签。要发给别人看角色走路的样子，用不着把另外两段删掉。

1. 在 [查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) 里打开 `.ase` 或 `.aseprite` 文件。
2. 在「动画范围」里选「走路」，播放一遍，检查首尾两帧能不能接上。
3. 点「导出…」→「导出动画（.gif）」。只要其中一帧，停在那一帧，选「导出当前帧（.png）」。

![旧版查看器的文件菜单，列有 GIF 和 PNG 导出选项](images/viewer-file-menu.png)

在查看器里隐藏背景图层，导出的图片也会隐藏背景。点「在 Xprite 中编辑此文件」时，编辑器读的是原文件，背景图层还在。

## 改完怎么交回给用 Aseprite 的人？

Xprite 不用注册。打开工程后，图层组、瓦片地图、动画标签和每帧的时长都能在编辑器里继续改。比如抬脚那一帧只有 80 毫秒，把它改到 120 毫秒，其他帧的时长保持不变。

![打开 example.aseprite 后的 Xprite，左侧是图层，下方是帧，画布上开着洋葱皮](images/editor-with-aseprite.png)

点「文件」→「另存为」，选「资源管理器」，把格式设为 `.aseprite`。把这份文件发给对方，图层和帧还能分开编辑。

![另存为对话框，保存位置并排着浏览器和资源管理器](images/save-as-browser-or-files.png)

如果选「浏览器」，同一台设备上的同一个浏览器可以自动恢复上次保存的多个文档标签页。清除网站数据会删掉这些工程和恢复备份。换电脑前，先用「资源管理器」另存一份。

Xprite 能打开的 Aseprite 工程，宽和高各不超过 32,768 像素，最多 4,096 帧、256 个图层。要运行 Aseprite 的 [脚本、扩展或命令行导出](https://www.aseprite.org/docs/)，还得用桌面版。

## 哪些内容换了编辑器会变？

[Pixelorama](https://pixelorama.org/user_manual/installation) 从 [v1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2) 起可以导出 `.aseprite`。不过 [导入](https://pixelorama.org/user_manual/Import) 时会跳过切片，灰度图也会转成 RGBA。再导出时，原来的切片不会跟着回来。要对着脚步声调走路动画，Pixelorama 的音频图层就很方便。

[Novaboard](https://marcel0ll.itch.io/novaboard) 可以直接导出 MP4，也能打开 ORA 和 GAL 文件。[Manabit](https://manabit.app/docs/features/advanced-exports/) 可以把一段动画的各帧排在一张 PNG 上，游戏里按格子取帧。

在 Xprite 里，PSD 和 PSB 文件在本机解码。要拿视频当动作参考，可以打开浏览器能解码的 MP4、MOV 或 WebM，选取片段、尺寸和帧率。导入后时间轴上只有画面，声音不会带进来。

要看光源换到角色另一侧的效果，先生成法线贴图，再打开「视图」→「光照预览」。选好原图和法线图层，移动指针就能改变光源位置。

## 常见问题

### Aseprite 有网页版吗？

没有。官方提供 Windows、macOS 和 Ubuntu 安装包。

### `.ase` 和 `.aseprite` 有区别吗？

两者是同一种文件格式，Xprite 都能打开。

### 在浏览器里打开的文件会上传吗？

Xprite 查看器在本机读取文件，不会上传。编辑器存到「浏览器」的工程也只留在当前设备上。

---

[打开查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) 可以直接 [导出 GIF](/tools/viewer/#export-gif)。要改图层，打开 [Xprite 编辑器](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)。另见 [PSD 转 Aseprite](/zh-CN/compare/psd-to-aseprite/) 和 [在 iPad 上编辑 Aseprite 工程](/zh-CN/compare/aseprite-on-ipad/)。
