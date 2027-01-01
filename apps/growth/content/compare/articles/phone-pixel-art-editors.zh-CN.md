---
published: 2027-01-01
updated: 2027-01-01
---

# 手机上的像素画工具：Xprite、Pixel Studio 与 dotpict

在手机上画像素画，卡手的地方通常就两个：指尖太粗挡住落点，以及画完以后文件带不回电脑。

如果你不想装 App，希望免费、无广告，还能直接打开和保存 `.aseprite` 工程，可以在手机浏览器里打开 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors)。它带触控板光标模式，手指滑动时只移动准星，不挡像素，也能在本地导入 `.psd` 和 `.psb`。更偏好原生客户端的话，**Pixel Studio** 的多层动画和格式导出更成熟，**dotpict** 则靠单指光标和每日主题社区攒了不少日常用户。

按场景分，大致是这样：

- **浏览器即开、无广告、需要读写 `.aseprite`：**用 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors)，Safari 和 Chrome 都能直接打开，不用注册，文件留在手机本地。
- **原生 Android / iOS 应用、经常导 GIF 和精灵表：**选 **Pixel Studio**，原生离线稳定，买 PRO 以后还能用 Google Drive 同步。
- **碎片时间画小图、想看每日主题和社区：**选 **dotpict**，画完顺手就能发到社区里。

## 对比一览

|                  | Xprite                       | Pixel Studio                  | dotpict                 |
| ---------------- | ---------------------------- | ----------------------------- | ----------------------- |
| 价格与广告       | 🆓 免费，无广告无内购        | 💰 免费带广告，PRO 需付费     | 💰 免费带广告，含内购   |
| 平台与安装       | ✅ 手机浏览器（支持 PWA）    | ✅ 原生 Android / iOS         | ✅ 原生 Android / iOS   |
| 单指精准点画     | ✅ 触控板光标 / 直接触控     | ✅ 触控与部分手写笔           | ✅ 经典单指光标         |
| 图层与帧动画     | ✅ 图层、标签与洋葱皮        | ✅ 图层、GIF 与精灵表         | ✅ 支持帧动画           |
| 读取 `.aseprite` | ✅ 直接打开                  | ✅ 可读 `.ase` / `.aseprite`  | ❌ 不支持               |
| 保存 `.aseprite` | ✅ 原样存回 `.aseprite`      | ❌ 无法保存回 `.aseprite`     | ❌ 不支持               |
| 离线使用         | ⚠️ 需先联网打开一次          | ✅ 原生本地离线               | ✅ 原生本地离线         |
| 跨设备传文件     | ⚠️ 通过资源管理器保存        | 💰 PRO Drive 同步（分商店）   | ⚠️ 导出偏弱，无官方同步 |
| 每日主题与社区   | ❌ 不含社区                  | —                             | ✅ 每日主题与社区       |

## Pixel Studio 做得更好的地方

**Pixel Studio** 是专门为 [Android](https://play.google.com/store/apps/details?id=com.PixelStudio&hl=en）和 [iOS](https://apps.apple.com/us/app/pixel-studio-for-pixel-art/id1404203859?platform=ipad）做的原生客户端。图层、帧动画、GIF 和精灵表导出、手势缩放、竖屏界面以及部分移动端手写笔都做得比较全。文件直接存在 App 里，离线打开不受浏览器缓存回收影响。

如果要在手机和电脑版 Aseprite 之间来回改同一份文件，有两个地方会卡住：

- **`.aseprite` 只能读，不能写回：**按[官方格式表](https://github.com/hippogamesunity/PixelStudioHub/wiki/Image-formats）的说法，Pixel Studio 能打开 `.ase` 和 `.aseprite`，但存不回去。要留住图层和动画，只能存成它自己的 `.psp` 或 `.psx`，不能只导 PNG 或 GIF。
- **同步和授权分开算：**免费版 Google Drive Backup 只上传不下载，多设备同步要买 PRO（见 [Drive FAQ](https://github.com/hippogamesunity/PixelStudioHub/wiki/Google-Drive-FAQ)）。PRO 和 PRO CROSS 覆盖的应用商店不一样，付费前要看清（见 [PRO 说明](https://github.com/hippogamesunity/PixelStudioHub/wiki/Cross-platform-PRO)）。

## dotpict 做得更好的地方

**dotpict**（[App Store](https://apps.apple.com/us/app/dotpict/id995653343?platform=ipad)）把单指光标做成了招牌：手指在屏幕上滑，准星跟着走，点一下落一个像素，指尖不会挡住正在画的位置。它还带每日主题、社区活动和动画工具，适合每天花十几分钟画一张小图顺手发出去。

如果后面还要把稿子带回电脑接着改，它就不太顺手：

- **免费版有广告和内购：**一部分功能要付费解锁。
- **偏重成品发布，不支持 `.aseprite`：**官方介绍强调自动保存和社区投稿，没有面向跨设备续编的源文件同步，也打不开 `.aseprite`。

## 什么时候用 Xprite

**Xprite** 跑在手机浏览器里，免费、没广告、没内购，也不用注册账号。更适合想在手机上逐像素点画、改完还能直接回电脑用 Aseprite 接着干活的人。

- **触控板光标：**单指滑动只移动准星，轻点落下一个像素，短停约 160ms 再拖可以连续画线或拉图形。没有手写笔，手指也不会挡住目标像素。
- **弹簧工具：**画画时按住工具栏里的橡皮擦或取色器不松手，就能临时切过去用，松手立刻回到刚才的工具，不用来回点切换。
- **竖屏布局与手势：**竖屏下画布、快捷工具栏、调色板和时间轴收进紧凑布局，并适配刘海和安全区；工具栏里直接标出当前工具的前景色块。双指平移、捏合缩放、双指轻点撤销、三指轻点重做，触控手势还可以开震动反馈，选区靠快捷工具栏每次挪 1 像素。
- **`.aseprite` 读写与 PSD 导入：**直接打开和保存 `.ase`、`.aseprite`，保留图层、分组、瓦片地图、动画标签和毫秒帧时长；支持在浏览器本地导入 `.psd` 和 `.psb`，添加到主屏幕以后可以离线当 PWA 用。

![竖屏手机里的 Xprite 触控板光标模式：画布上的 example.aseprite 显示十字准星，左侧快捷工具栏高亮触控板光标开关，底部收纳调色板与时间轴](images/phone-trackpad-cursor.png）用之前也有几件事要先知道：

- **没有云同步：**存在「浏览器」里的工程只留在这台手机的当前浏览器里，清网站数据会一并删掉。换设备要通过「文件」→「另存为」→「资源管理器」手动存文件。
- **没有社区和每日主题：**Xprite 就是个编辑器，没有 dotpict 那套打卡和信息流。
- **打不开 `.psp` 和 `.psx`：**Pixel Studio 的专有工程不能直接导入。
- **受手机浏览器内存限制：**画布很大、图层很多或者帧数很长时，手机浏览器比桌面端更早达到内存上限，可能会卡顿或打不开。

## 手机上怎么用 Xprite

第一次在竖屏手机上画，改下面三处会顺手不少：

1. **打开触控板光标：**在「视图」→「显示」→「快捷工具栏」里点一下「触控板光标」，或者去「编辑」→「首选项」→「触摸」→「单指操作」选「手指触控板光标」。滑动挪准星、轻点落笔、短停再拖连续画（见[手指与笔](/zh-CN/help/#手指与笔））。
2. **用长按切换工具和手势：**按住工具栏里的另一个工具临时使用，松手自动切回；双指轻点撤销、三指轻点重做。需要震动反馈的话，在触摸首选项里勾上「触摸手势震动反馈」。
3. **把文件存进手机「文件」，离线前先开一次：**改完用「文件」→「另存为」→「资源管理器」存一份 `.aseprite` 到本地，随时传回电脑版 Aseprite（见[保存与恢复](/zh-CN/help/#保存与恢复））。离线画之前，先把网页添加到主屏幕并联网打开一次（见[添加到桌面与离线使用](/zh-CN/help/#添加到桌面与离线使用））。

![首选项里的触摸页，包含单指操作、捏合缩放方式、多指撤销重做手势、触摸手势震动反馈与长按延迟设置](images/touch-settings.png)

## 常见问题

### 手机上有没有免费、无广告的像素画软件？

有。在手机浏览器打开 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors）就能免费画，没广告、没内购，也不用注册，支持图层、帧动画、触控板光标和完整读写 `.aseprite`。Pixel Studio 和 dotpict 也有免费版，但都带广告或付费升级项。

### 手机屏幕这么小，怎么画才不会被手指挡住像素？

在 Xprite 里打开「触控板光标」（快捷工具栏里有开关，也可以去「编辑」→「首选项」→「触摸」→「单指操作」里选）。手指滑动时准星错开指尖移动，轻点落一个像素，短停后再拖就能连续画线。原生 App 里，dotpict 用的也是类似的单指光标。

### 手机能直接打开并保存 `.aseprite` 工程文件吗？

可以。Xprite 在手机 Safari 或 Chrome 里能直接打开 `.ase` 和 `.aseprite`，改完用「文件」→「另存为」→「资源管理器」就能存回标准 `.aseprite`。Pixel Studio 只能读、不能写回，dotpict 不支持该格式。

### Xprite 适合替代 dotpict 或 Pixel Studio 吗？

如果你在意无广告、完整读写 `.aseprite`、本地导 PSD/PSB，又需要触控板光标点画，Xprite 可以直接替代。但如果更看重每日主题打卡和社区，选 dotpict 更合适；如果依赖原生 App 的 PRO Drive 同步，或者手里已经有很多 `.psp`/`.psx` 工程，继续用 Pixel Studio 更省事。

### Xprite 在手机上能离线画吗？作品存在哪里？

可以。先把 Xprite 添加到主屏幕并联网打开一次，缓存资源后就能离线用。存在「浏览器」里的工程只留在本机当前浏览器、不会同步；重要作品记得用「文件」→「另存为」→「资源管理器」存一份文件，清浏览器数据时才不会丢。

---

可以直接在手机浏览器里试试：[打开 Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors)，或者先用 [Aseprite 查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=phone-pixel-art-editors）看看手头的 `.aseprite` 文件。如果平时也用平板，可以看 [iPad 上的 Aseprite](/zh-CN/compare/aseprite-on-ipad/）和[触控与手写笔绘图](/zh-CN/features/touch-drawing/)。
