---
published: 2026-12-25
updated: 2027-01-01
---

# How to convert a layered PSD to an Aseprite project

Desktop Aseprite has no built-in PSD reader. Open a `.psd` or `.psb` in [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), save it as `.aseprite`, then open that file in Aseprite. Xprite is free and open source. The editor code is licensed under GPL-2.0-only, and the conversion runs in your browser.

Take a character on one layer and a background on another. A single PNG combines them. Open the layered file in [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) and you can still move the character. Its drop shadow takes a little more care. You can paint over the shadow, but changing its angle takes the original Photoshop file.

## Four ways to bring artwork into Aseprite

| | Xprite | aseprite-psd | Lua scripts | PNG export |
| --- | --- | --- | --- | --- |
| Price | 🆓 Free and open source | 🆓 Free and open source | 🆓 Free and open source | 🆓 Free |
| Setup | ✅ Browser | ⚠️ Install extension | ⚠️ Install scripts | ✅ Export in the source app |
| Input | ✅ PSD and PSB | ✅ PSD and PSB | ⚠️ Some 8-bit PSDs | ⚠️ Convert to PNG first |
| Layers | ✅ Nested groups | ✅ Groups | ⚠️ Basic groups | ❌ One flat image |
| Animation | ✅ Frames and sampled video timelines | ✅ Frame animation | ❌ Single frame | ⚠️ Numbered sequence |
| PSD export | ❌ No | ✅ PSD and PSB | ⚠️ Separate script | ❌ No |

If the file has to go back to Photoshop, [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) converts in both directions. It also comes with a command-line tool for batch jobs. [Tin-01’s Lua importer](https://github.com/Tin-01/aseprite-psd-scripts) targets the 8-bit RGB and RGBA files written by its companion export script.

## Save a layered .aseprite file in the browser

1. In [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), choose **File → Open…** and select the PSD or PSB.
2. Expand the groups in the timeline. Toggle the character layer and check the shadow and outline. For animation, step through the frames and check their timing.
3. Choose **File → Save As → File Manager** and save as `.aseprite`. The [Aseprite Viewer](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) can show the layers or export a PNG or GIF.

## What stays editable

Xprite keeps nested groups, visibility, locks and slices. You can still switch between 19 blend modes, including Multiply and Screen. For 8 other Photoshop modes, including Linear Burn, Xprite mixes the layer with the backdrop on import. Those pixels keep the resulting color even if you replace the background later.

Pixel masks, vector masks, clipping masks and supported layer styles affect the imported pixels. Xprite also applies 15 kinds of adjustment, including Curves and Levels. It skips hidden and unsupported adjustments. Keep the PSD if you still need to edit text, paths or curve points.

Each side can be up to 32,768 pixels long, with a separate cap of 64 million pixels. A 10,000 × 10,000 canvas fits the first limit but has 100 million pixels. Groups count toward the 256-layer limit. File size and decoded memory use also matter.

Photoshop frame animations can have up to 4,096 frames. For a video timeline, Xprite samples up to 240 frames evenly across the work area.

## Getting the file out of the drawing app

In Photoshop or Clip Studio Paint, save a layered PSD or PSB. For a Clip Studio Paint animation, export a numbered PNG sequence if you need each rendered frame.

In Procreate, tap **Actions → Share → PSD** and save to Files. Open it from Safari to [keep working on the iPad](/compare/aseprite-on-ipad/).

## FAQ

### Can Aseprite open PSD files directly?

Desktop Aseprite needs a converter or an extension such as [aseprite-psd](https://github.com/minerva-studio/aseprite-psd).

### How do you import a layered PSD without plugins?

Open the PSD in [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), save as `.aseprite` and open the result in desktop Aseprite.

### Do groups, masks, styles and frame animations survive conversion?

Groups and animation frames stay editable. Supported masks and styles become part of the pixels.

### Can Xprite or Aseprite export a PSD?

Xprite only imports PSD and PSB. For export, use the aseprite-psd extension in desktop Aseprite.

### Why won’t Aseprite open a Photoshop `.ase` file?

Adobe Swatch Exchange uses `.ase` for color swatches. Aseprite uses the same extension for a sprite project. Save layered artwork as PSD or PSB.

### Does conversion upload the PSD?

No. Your browser reads the original and writes the new file locally.

---

[Open a PSD in Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Aseprite Viewer](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Aseprite online](/compare/aseprite-online/) · [Aseprite project support](/features/aseprite-projects/)
