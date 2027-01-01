---
published: 2026-10-10
updated: 2027-01-01
---

# How to edit Aseprite files online

[Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) has no official web app. To edit a layer or change a frame's duration, open the `.aseprite` file in [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) or Pixelorama. Both are free and open source, and both can export `.aseprite`. To play the animation or grab a frame, drop the file into the [Xprite viewer](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online).

| Browser editor | Cost | Opening `.aseprite` | Export examples |
| --- | --- | --- | --- |
| Xprite | 🆓 Free and open source | ✅ Layers, tags and tilemaps | ✅ `.aseprite`, GIF, APNG, sprite sheets |
| Pixelorama | 🆓 Free and open source | ⚠️ Grayscale becomes RGBA | ✅ `.aseprite`, GIF, sprite sheets |
| Novaboard | 🆓 Free | ✅ Supported | ✅ MP4, GIF, JSON atlases |
| Manabit | 🆓 Free tier | ✅ Supported | ✅ PNG, GIF, animation strips |

Manabit requires you to [sign in to save a project](https://manabit.app/docs/features/available-for-free/). Xprite saves files locally without an account.

## Export just the walk cycle

A character file might have three tags called Idle, Walk and Jump. To send someone the walk cycle, leave the other two in the file.

1. Open the `.ase` or `.aseprite` file in the [viewer](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online).
2. Under **Animation range**, select Walk. Play the loop to see how the last frame leads into the first.
3. Choose **Export… → Export animation (.gif)**. For a still, pause and choose **Export current frame (.png)**.

![Earlier viewer File menu with GIF and PNG export commands](images/viewer-file-menu-en.png)

Hide the background in the viewer and it disappears from the export too. **Edit this file in Xprite** opens the original file, where the background layer is still there.

## Save a copy that opens in desktop Aseprite

Xprite opens the project without asking for an account. Layer groups, tilemaps, tags and frame durations carry over. If a foot lifts too soon, change the contact frame from 80 ms to 120 ms. The rest of the frames keep their timing.

![Xprite with example.aseprite open: layers and frames in the timeline at the bottom, and onion skin turned on](images/editor-with-aseprite-en.png)

Choose **File → Save As → File Manager** and save as `.aseprite`. Send that file to anyone who needs to edit the layers separately.

![The Save As dialog, with Browser and File Manager side by side under Save destination](images/save-as-browser-or-files-en.png)

The **Browser** option keeps the project on this device. Xprite can automatically restore several saved document tabs in the same browser. Clearing site data deletes those projects and recovery copies. Save a file before switching computers.

Xprite accepts Aseprite projects up to 32,768 pixels per side, 4,096 frames and 256 layers. Keep desktop Aseprite for [scripts, extensions and command-line exports](https://www.aseprite.org/docs/).

## What changes when you switch editors?

[Pixelorama](https://pixelorama.org/user_manual/installation) added `.aseprite` export in [v1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2). Its [importer](https://pixelorama.org/user_manual/Import) skips slices and converts grayscale to RGBA. Exporting the file again won't restore the slices. For timing footsteps to a recording, you can put the audio on its own layer.

[Novaboard](https://marcel0ll.itch.io/novaboard) opens ORA and GAL files and exports MP4. [Manabit](https://manabit.app/docs/features/advanced-exports/) can lay out animation frames in a single PNG for a game to read one cell at a time.

Xprite reads PSD and PSB files locally. For motion reference, open an MP4, MOV or WebM file your browser can decode. Select a clip, dimensions and frame rate. Only the pictures go on the timeline. Audio stays out of the project.

To see how a character looks lit from the other side, generate a normal map. Open **View → Lighting Preview**, select the artwork and normal layers, then move the pointer to move the light.

## FAQ

### Is there an official web version of Aseprite?

No. Aseprite distributes desktop apps for Windows, macOS and Ubuntu.

### Is there a difference between `.ase` and `.aseprite`?

No, they're the same format. Xprite opens both extensions.

### Are files opened in the browser uploaded?

The Xprite viewer processes files on your device and doesn't upload them. Projects the editor saves to **Browser** also stay on the current device.

---

[Open the viewer](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) to [export a GIF](/tools/viewer/#export-gif) or [open Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) to edit layers. See also [PSD to Aseprite](/compare/psd-to-aseprite/) and [Aseprite on iPad](/compare/aseprite-on-ipad/).
