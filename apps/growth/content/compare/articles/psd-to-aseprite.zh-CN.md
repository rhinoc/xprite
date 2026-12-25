---
published: 2026-12-25
updated: 2026-12-25
---

# Aseprite 打不开 PSD？免费在线把 PSD 转成 .aseprite

Aseprite 原生不支持打开或导入 `.psd` 和 `.psb` 文件，直接拖进软件通常会报错或无法识别。如果你只是想把 Photoshop、Procreate 或 Clip Studio Paint 的分层稿转进 Aseprite 继续画，不用装插件，也不用逐层导出 PNG：在浏览器打开 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) 就能免费导入 PSD/PSB，保留图层、分组、蒙版、样式与帧动画，再直接另存为 `.aseprite` 回桌面版使用。文件全程在本机解码，不上传服务器。

不同需求适合的方案不一样：

- **免插件在线把 PSD/PSB 转成 `.aseprite`：**直接用浏览器里的 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)，免安装、免注册，打开后可直接编辑或另存 `.aseprite`。
- **留在桌面版 Aseprite 里操作，或者要把 `.aseprite` 导出成 `.psd`：**安装开源扩展 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd)，或者用支持导出 PSD 的 Novaboard、Resprite。
- **只需要单张静态参考图，不需要保留图层：**在原软件直接导出 PNG 或 PNG 序列，再拖进 Aseprite。

## Aseprite 导入 PSD 的 4 种方法对比

|                      | Xprite                   | aseprite-psd            | Lua 脚本              | 手动 PNG             |
| -------------------- | ------------------------ | ----------------------- | --------------------- | -------------------- |
| 价格                 | 🆓 免费                  | 🆓 免费开源             | 🆓 免费开源           | 🆓 免费              |
| 安装门槛             | ✅ 浏览器打开即用        | ⚠️ 需桌面版并装扩展     | ⚠️ 需放进脚本目录     | ✅ 不用装插件        |
| 支持格式             | ✅ PSD 和 PSB            | ✅ PSD 和 PSB           | ⚠️ 多限 8 位基础 PSD  | ❌ 需先转 PNG        |
| 图层与分组           | ✅ 保留分组与混合模式    | ✅ 保留分组与透明度     | ⚠️ 基础图层与分组     | ❌ 图层会合并        |
| 蒙版、样式与调整图层 | ✅ 自动烘焙保留效果      | ⚠️ 复杂 PS 特性易丢失   | ❌ 通常直接忽略       | ⚠️ 需手动逐层压平    |
| 动画时间轴           | ✅ 帧动画与视频时间轴    | ✅ Photoshop 帧动画     | ❌ 多只支持静态帧     | ⚠️ 需逐帧导序列      |
| 保存为 `.aseprite`   | ✅ 直接另存为 `.aseprite` | ✅ 在 Aseprite 内保存   | ✅ 在 Aseprite 内保存 | ✅ 导入后再另存      |
| 反向导出 `.psd`      | ❌ 暂不支持              | ✅ 支持导出 PSD/PSB     | ⚠️ 需另装导出脚本     | ❌ 不支持            |

如果你习惯在桌面版 Aseprite 里安装扩展：`aseprite-psd` 安装后会把入口加在 `File → Import → Import PSD/PSB...` 和 `File → Export → Export PSD/PSB...`，不能直接靠系统双击 `.psd` 打开；社区的 `import from psd.lua` 等脚本则需要放进 `File → Scripts → Open Scripts Folder`，一般只解析 8 位 RGB/RGBA 基础图层。

## 不用插件：3 步在线把 PSD 转成 .aseprite

没有安装 Photoshop 或 Aseprite 插件，也能在浏览器里完成 PSD 到 `.aseprite` 的分层转换：

1. 打开 [Xprite 编辑器](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)，点「文件」→「打开…」，或者直接把 `.psd`、`.psb` 文件拖进窗口。解析在浏览器本地运行，文件不会上传到云端。
2. 在图层列表和时间轴里核对画面。Xprite 会保留嵌套图层组、可见性、锁定状态、切片和 19 种通用混合模式。像素蒙版、矢量蒙版、剪贴蒙版、15 种常见调整图层、投影和描边等图层样式，以及 8 种 Photoshop 独有混合模式，都会按原视觉效果烘焙进像素图层。文件里如果有 Photoshop 帧动画或视频时间轴，也会拆成对应帧。
3. 你可以直接在 Xprite 里修像素、做动画，也可以点「文件」→「另存为」→「资源管理器」，把结果存成标准 `.aseprite` 文件，再拿回桌面版 Aseprite 继续编辑。

导入前有两条实际限制需要注意：

- **非破坏性特性会栅格化：**蒙版、剪贴蒙版、图层样式、调整图层、矢量形状和文字图层在导入后会变成普通像素图层，不再保留 Photoshop 里的实时参数。
- **尺寸、图层与帧数上限：**画布单边超过 32,768 像素，或者超过 256 个图层、4,096 帧的文件无法打开；视频时间轴最多采样 240 帧。

导出 `.aseprite` 后，如果只想快速预览图层或直接转 PNG、GIF，也可以打开 [Aseprite 查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)。

## 从 Photoshop、Procreate、Clip Studio Paint 导入分层到 Aseprite

很多像素画创作者会先在其他软件里打草稿、画立绘，再用 `.psd` 把分层转进 Aseprite：

- **Photoshop：**直接保存 `.psd` 或大型文档 `.psb`，拖进 Xprite 就能保留分层转成 `.aseprite`。如果之前一直用 Photoshop 的「文件 → 导出 → 将图层导出到文件」批量导 PNG，再逐张拼回 Aseprite，现在省掉了手动对齐图层的步骤。准备做像素精修前，建议先把画布缩放到目标像素尺寸再导入。
- **Procreate（iPad）：**点左上角「操作」→「共享」→「PSD」，把文件存到 iPad 的「文件」App，再用 Safari 打开 Xprite 导入即可。平时想在平板上直接改 `.aseprite`，可以看 [iPad 上的 Aseprite](/zh-CN/compare/aseprite-on-ipad/)。
- **Clip Studio Paint：**点「文件」→「另存为」选 `.psd` 或 `.psb`，就能带走图层和文件夹结构。不过 CSP 动画时间轴不会按 Photoshop 帧动画格式写入 PSD，逐帧动画还是导出 PNG 序列再导入更稳妥。

## 什么时候用 aseprite-psd 插件、Novaboard 或 Resprite 更合适

Xprite 目前只解决「打开 PSD/PSB 并保存为 `.aseprite`」这一侧的需求。遇到下面几种场景，选其他工具更合适：

- **需要把 `.aseprite` 导出成 `.psd`：**Xprite 暂不支持导出 `.psd`。如果你要给 Photoshop、Live2D 或 Spine 交付分层 PSD，桌面版 Aseprite 可以装开源扩展 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd)（双向支持 PSD/PSB 导入和导出）；网页端可以看 [Novaboard](https://marcel0ll.itch.io/novaboard)，多端原生应用可以看 Resprite。
- **批量转换几十个 PSD 或接进构建脚本：**`aseprite-psd` 自带独立命令行工具（CLI），配合 Aseprite 脚本做批处理比手动逐个转换快得多。
- **作品还没定稿，要反复改文字或非破坏性调色：**继续留在 Photoshop、Photopea 或 Clip Studio Paint 里调整，等构图和文字确定后再转入像素编辑器更省时间。

## 常见问题

### Aseprite 支持打开 PSD 文件吗？

原生不支持。桌面版 Aseprite 默认读写 `.ase`、`.aseprite` 和 PNG、GIF 等格式，没有内建 `.psd` 读取器。要导入分层 PSD，可以用支持 PSD 的网页编辑器（如 Xprite）转成 `.aseprite`，或在桌面版安装 `aseprite-psd` 扩展。

### 怎么不用插件把 PSD 图层导入 Aseprite？

在浏览器打开 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)，拖入 `.psd` 或 `.psb` 文件，再用「文件」→「另存为」→「资源管理器」保存为 `.aseprite`。拿到这个文件后，就能在桌面版 Aseprite 里直接打开所有图层。

### 导入 PSD 后，图层组、蒙版、样式和帧动画会保留吗？

会。Xprite 会保留嵌套图层组、可见性、切片、19 种常见混合模式以及 Photoshop 帧动画和时间轴。像素蒙版、矢量蒙版、剪贴蒙版、15 种调整图层和常见图层样式会按视觉效果烘焙为像素图层，不会像多数轻量脚本那样直接丢掉。

### Aseprite 怎么把文件导出成 PSD？Xprite 支持吗？

Xprite 目前不支持导出 `.psd`，只支持导入 `.psd`/`.psb` 并导出 `.aseprite`、PNG、GIF、APNG、WebP 和精灵表。要把 `.aseprite` 导回 `.psd`，建议在桌面版安装 `aseprite-psd` 扩展，或使用 Novaboard、Resprite。

### 为什么 Photoshop 里的 `.ase` 文件和 Aseprite 打不开彼此？

两者只是扩展名撞车。Photoshop 里的 `.ase` 是 Adobe Swatch Exchange 色板文件，只存颜色列表；Aseprite 的 `.ase` 和 `.aseprite` 才是像素工程文件。要把 Photoshop 图层带进 Aseprite，请存成 `.psd` 或 `.psb`。

### 在浏览器里在线转换 PSD 会上传文件吗？

不会。Xprite 在你的浏览器本地解码 PSD 并生成 `.aseprite`，项目文件不会上传到任何服务器。

---

现在就能[在 Xprite 中免费打开 PSD](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)，或用 [Aseprite 查看器](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)检查 `.aseprite` 文件。更多浏览器工具对比见[在线编辑 Aseprite](/zh-CN/compare/aseprite-online/)，格式兼容说明见[继续编辑 Aseprite 工程](/zh-CN/features/aseprite-projects/)。
