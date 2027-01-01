---
published: 2026-10-10
updated: 2027-01-01
---

# 在 iPad 上打开和修改 Aseprite 工程

[Aseprite 官网](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) 只提供电脑安装包。要在 iPad 上接着画，用 Safari 打开 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad)，点「文件」→「打开...」，选一份 `.ase` 或 `.aseprite` 文件。Xprite 免费开源，不用安装，也不用注册。

比如画走路动画时，你把抬脚那一帧延长了 50 毫秒。改完还要回电脑上调图层，就得把工程存成 `.aseprite`。导出 GIF 能看出这 50 毫秒的差别，打开 GIF 却找不到原来的图层了。

![打开 example.aseprite 后的 Xprite，左侧是图层，下方是帧，画布上开着洋葱皮](images/editor-with-aseprite.png)

## 哪些 iPad 编辑器能把工程存回去？

| 编辑器 | Xprite | Pixquare | Resprite | Pixaki Pro |
| --- | --- | --- | --- | --- |
| 费用 | 🆓 免费开源 | 💰 买断 | 💰 订阅或买断 | 💰 另购 Pro |
| 导入 `.aseprite` 后 | ✅ 保留图层、标签和帧时长 | ✅ 可保留原格式 | ⚠️ 转成 `.resprite` | ✅ 读入图层和帧 |
| 存回 `.aseprite` | ✅ 另存为 | ✅ 支持 | ⚠️ 导出副本 | ✅ 保留图层和单元格 |
| 离线使用 | ⚠️ 先联网打开一次 | ✅ 本机工程 | ✅ 本机工程 | ✅ 本机工程 |
| 跨设备同步 | ⚠️ 手动存文件 | ✅ iCloud | ⚠️ 手动导出 `.resprite` | ✅ iCloud |
| 轻点两下 Apple Pencil | ❌ | ✅ | ✅ | ✅ |
| 轻捏 Apple Pencil Pro | ❌ | ✅ | ✅ | — |

[Pixquare](https://docs.pixquare.art/pixquare-file/create-import) 可以选原格式，也可以转成 `.px`。选原格式会关掉自动保存、自动备份和延时录像。要保留这些功能，可以先转成 `.px`，画完再 [导出](https://docs.pixquare.art/pixquare-file/exporting) `.aseprite`。

[Resprite](https://resprite.fengeon.com/docs/files/aseprite) 会把帧时长换算到自己的时间轴上。它把标签转成不能重叠的片段，标签的重复次数也会丢失。如果「走路」和「转身」共用了一帧，导入后记得检查两个片段的起止位置。

[Pixaki Pro](https://pixaki.com/user-guide/export/) 按工程帧率设置每张画面停留多久。比如在 10 fps 下，一张画面占 3 帧就停留 0.3 秒。它还能直接导出 QuickTime 视频。

## 用 Apple Pencil 画，手指会留下笔迹吗？

默认情况下，第一次用 Apple Pencil 在画布上落笔后，单指就改成平移画布。想从一开始就用手指平移，在「编辑」→「首选项」→「触摸」→「单指操作」里选「手指导航」。

![首选项里的触摸页，单指操作停在自动：使用笔前允许手指绘制](images/touch-settings.png)

放大画布，用铅笔沿着一行像素描线。笔尖刚好贴着格子边缘时，稍微一抖就可能多画一格。打开「像素级精准」后，笔尖要越过边界约 0.25 个像素，落点才会换到下一格。

没有笔时，选「手指触控板光标」。手指在旁边滑动就能移动准星，轻点在准星处落笔。要连续画，按住约 160 毫秒再滑动。

- 按住工具栏里的橡皮，用笔擦掉多余的像素。手指一松，就切回原来的工具。
- 双指轻点撤销，三指轻点重做。「触摸手势震动反馈」能否生效取决于设备和浏览器。详见 [手指与笔](/zh-CN/help/#手指与笔)。
- 要把选区往右挪一个像素，点一次 [快捷工具栏](/zh-CN/help/#快捷操作栏) 上的右箭头。

![快捷工具栏贴在窗口左侧，里面有方向按钮，底部还可以展开更多图标](images/shortcut-toolbar.png)

如果习惯轻点两下笔身切橡皮，Pixquare、Resprite 和 Pixaki 都支持这个手势。轻捏 Apple Pencil Pro 可以在 [Pixquare](https://docs.pixquare.art/interface-and-gestures/gestures-and-quick-actions) 里调出调色板，也可以在 [Resprite](https://resprite.fengeon.com/docs/drawing/gesture) 里打开环形菜单。Xprite 没有这两项笔身手势设置。

## 怎么把修改带回电脑？

```article-diagram
{
  "kind": "flow",
  "label": "同一份 .aseprite 在电脑和 iPad 之间",
  "steps": [
    {
      "label": "导入工程",
      "detail": "在 Safari 浏览器里打开 Xprite，导入 .aseprite，图层和帧会一起读进来。"
    },
    {
      "label": "修改图层和帧",
      "detail": "在 iPad 上接着画，或者调整动画。"
    },
    {
      "label": "另存为 .aseprite",
      "detail": "「文件」→「另存为」→「资源管理器」，文件存到这台设备上。"
    },
    {
      "label": "拷回电脑",
      "detail": "用原来的编辑器打开，继续修改。"
    }
  ]
}
```

「另存为」里选「资源管理器」，文件就存到设备上。浏览器没有弹出保存窗口时，到下载目录找。把这份文件传回电脑，先检查图层和动画，再替换原稿。

![另存为对话框，保存位置并排着浏览器和资源管理器](images/save-as-browser-or-files.png)

选「浏览器」时，Xprite 会在这台 iPad 上保存工程。用同一个浏览器重新打开，还能自动恢复上次保存的文档标签页。清除网站数据会一起删掉浏览器里的工程和恢复备份，详见 [保存与恢复](/zh-CN/help/#保存与恢复)。

在 Procreate 里起的稿，可以先导出 PSD，再按 [PSD 转 Aseprite](/zh-CN/compare/psd-to-aseprite/) 的步骤导入。出门前也可以把 Xprite [添加到主屏幕](/zh-CN/help/#添加到桌面与离线使用)，联网打开一次，再试试离线打开。

## 常见问题

### Aseprite 有 iPad 版吗？

没有官方 iPad 版。用 Safari 打开 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) 就能编辑 `.aseprite` 工程。

### 没有 `.aseprite` 文件也能用 Xprite 吗？

能。新建画布就能画，做动画时再往时间轴里加帧。

### 两指轻点撤销和轻点两下笔身是一回事吗？

双指轻点是两根手指同时点画布，默认撤销一步。轻点两下笔身是用一根手指连点 Apple Pencil 的笔杆，Xprite 没有给它分配操作。

---

[预览工程](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad)，或 [在 Safari 里编辑](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad)。想把动画发给别人看，可以直接 [导出 GIF](/tools/viewer/#export-gif)。要在电脑浏览器里继续改，可以看 [在线编辑 Aseprite](/zh-CN/compare/aseprite-online/)。
