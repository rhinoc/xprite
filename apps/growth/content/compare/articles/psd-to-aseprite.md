---
published: 2026-12-25
updated: 2026-12-25
---

# PSD to Aseprite: Open & Import PSD Files Free Online

Aseprite cannot open or import `.psd` or `.psb` files natively—dropping a Photoshop document into desktop Aseprite usually fails or shows an unsupported-format error. To convert a layered PSD from Photoshop, Procreate, or Clip Studio Paint into Aseprite without installing plugins or exporting PNGs one layer at a time, open it free in [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite). Xprite decodes PSD and PSB files locally in your browser with no upload, preserves layers, groups, masks, styles, and frame animations, and saves straight to `.aseprite` for desktop Aseprite.

Pick the route that fits your workflow:

- **Convert PSD/PSB to `.aseprite` online with no plugins:** Open [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) free in your browser—no install, no sign-up, and files never leave your device.
- **Stay inside desktop Aseprite or export `.aseprite` back to `.psd`:** Install the open-source [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) extension, or use a tool with PSD export such as Novaboard or Resprite.
- **Import a flat reference or static frames without layers:** Export PNG files or a numbered PNG sequence from your source app and drag them into Aseprite.

## Can Aseprite Open PSD Files? 4 Import Methods Compared

|                            | Xprite                     | aseprite-psd                 | Lua scripts                | PNG export               |
| -------------------------- | -------------------------- | ---------------------------- | -------------------------- | ------------------------ |
| Price                      | 🆓 Free                    | 🆓 Free and open source      | 🆓 Free and open source    | 🆓 Free                  |
| Setup                      | ✅ Runs in the browser     | ⚠️ Needs desktop + extension | ⚠️ Copy into scripts dir   | ✅ No plugins            |
| File formats               | ✅ PSD and PSB             | ✅ PSD and PSB               | ⚠️ Mostly 8-bit basic PSD  | ❌ Export PNG first      |
| Layers and groups          | ✅ Groups and blend modes  | ✅ Groups and opacity        | ⚠️ Basic layers and groups | ❌ Layers flatten        |
| Masks, styles, adjustments | ✅ Baked to match visually | ⚠️ Complex PS features drop  | ❌ Usually skipped         | ⚠️ Flatten by hand       |
| Animation timeline         | ✅ Frame & video timelines | ✅ Photoshop frame animation | ❌ Mostly single frame     | ⚠️ Export frame sequence |
| Save as `.aseprite`        | ✅ Direct Save As          | ✅ Save inside Aseprite      | ✅ Save inside Aseprite    | ✅ Save after import     |
| Export back to `.psd`      | ❌ Not supported yet       | ✅ Exports PSD and PSB       | ⚠️ Needs export script     | ❌ No                    |

If you prefer working inside desktop Aseprite: the `aseprite-psd` extension adds **File → Import → Import PSD/PSB…** and **File → Export → Export PSD/PSB…** rather than native double-click opening. Community Lua scripts such as `import from psd.lua` go into **File → Scripts → Open Scripts Folder** and typically parse only 8-bit RGB/RGBA pixel layers.

## Convert PSD to .aseprite Online Without Plugins (3 Steps)

You don't need Photoshop or any Aseprite extension to convert a layered PSD into `.aseprite`:

1. Open the [Xprite editor](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), choose **File → Open…**, or drag your `.psd` or `.psb` file into the window. Decoding runs locally in your browser—nothing uploads.
2. Check your layers and timeline. Xprite preserves nested layer groups, visibility, locks, slices, and 19 standard blend modes. Pixel masks, vector masks, clipping masks, 15 common adjustment layers, layer styles (drop shadows, strokes, glows, bevels, overlays), and Photoshop's 8 extra blend modes are baked into the layer pixels so the visual result matches. Photoshop frame animations and video timelines become editable frames.
3. Keep editing pixels and frames in Xprite, or choose **File → Save As → File Manager** to save a standard `.aseprite` file and open it in desktop Aseprite.

Two practical limits apply on import:

- **Non-destructive features are rasterized:** Masks, clipping masks, layer styles, adjustment layers, vector shapes, and text layers become regular pixel layers instead of live Photoshop parameters.
- **Canvas, layer, and frame caps:** Files larger than 32,768 pixels per side, or with more than 256 layers or 4,096 frames, cannot be opened. Video timelines sample up to 240 frames.

Once you have an `.aseprite` file, you can also inspect layers or export PNG and GIF quickly with the [Aseprite Viewer](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite).

## Import Layered PSDs from Photoshop, Procreate, and Clip Studio Paint

Many pixel artists sketch or block out art in another app and use `.psd` as the bridge into Aseprite:

- **Photoshop:** Save as `.psd` or large-document `.psb` and drop it straight into Xprite to convert to `.aseprite`. If you previously used Photoshop's **File → Export → Layers to Files** to dump individual PNGs and re-stack them in Aseprite, this skips manual layer reassembly. For clean pixel art, resize down to your target pixel canvas before importing.
- **Procreate (iPad):** Tap **Actions → Share → PSD**, save to the iPad Files app, and open it in Xprite via Safari. For ongoing `.aseprite` editing on iPad, see [Aseprite on iPad](/compare/aseprite-on-ipad/).
- **Clip Studio Paint:** Choose **File → Save As** and pick `.psd` or `.psb` to carry over layers and folders. Because CSP does not write its animation timeline as Photoshop frame animation data in PSD files, export frame-by-frame animations as a PNG sequence instead.

## When aseprite-psd, Novaboard, or Resprite Fit Better

Xprite currently handles the **PSD/PSB → `.aseprite`** direction only. Another tool is a better fit in these cases:

- **Exporting `.aseprite` to `.psd`:** Xprite doesn't export `.psd` files yet. If you hand layered files from Aseprite to Photoshop, Live2D, or Spine, install the open-source [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) extension for two-way PSD/PSB import and export; in the browser, look at [Novaboard](https://marcel0ll.itch.io/novaboard), or Resprite for native apps.
- **Batch conversion and automated pipelines:** If you convert dozens of PSD files at once, the standalone CLI bundled with `aseprite-psd` plus Aseprite scripts is much faster than converting files one by one.
- **Live text and non-destructive grading:** While layouts, typography, or color grading are still changing, keep working in Photoshop, Photopea, or Clip Studio Paint until the art is ready for pixel work.

## FAQ

### Can Aseprite open PSD files natively?

No. Desktop Aseprite reads `.ase`, `.aseprite`, PNG, GIF, and similar formats, and has no built-in `.psd` reader. To bring layered PSDs in, convert them to `.aseprite` in a browser editor like Xprite or install the `aseprite-psd` extension.

### How do I import PSD layers into Aseprite without plugins?

Open [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) in your browser, drag in a `.psd` or `.psb` file, and use **File → Save As → File Manager** to save an `.aseprite` file. Desktop Aseprite opens that file with all layers intact.

### Are layer groups, masks, styles, and frame animations kept?

Yes. Xprite preserves nested layer groups, visibility, slices, 19 standard blend modes, and Photoshop frame or video timelines. Pixel masks, vector masks, clipping masks, 15 adjustment layers, and common layer styles are baked into pixel layers rather than dropped.

### Can I export `.aseprite` to PSD in Aseprite or Xprite?

Xprite does not export `.psd` yet—it imports `.psd`/`.psb` and exports `.aseprite`, PNG, GIF, APNG, WebP, and sprite sheets. To export `.aseprite` back to `.psd`, install the `aseprite-psd` extension in desktop Aseprite, or use Novaboard or Resprite.

### Why won't Photoshop `.ase` files open in Aseprite (or vice versa)?

They share the `.ase` extension by coincidence. Photoshop `.ase` files are Adobe Swatch Exchange color palettes, not layered artwork, while Aseprite `.ase` and `.aseprite` files are full sprite projects. Save layered Photoshop artwork as `.psd` or `.psb` instead.

### Are PSD files uploaded when converted online in Xprite?

No. Xprite decodes your PSD and builds the `.aseprite` file locally in your browser. Your artwork is never uploaded to a server.

---

Ready to convert a file? [Open PSD free in Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) or inspect `.aseprite` exports in the [Aseprite Viewer](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite). Compare more browser editors in [Aseprite online](/compare/aseprite-online/), or read format details in [Edit Aseprite projects](/features/aseprite-projects/).
