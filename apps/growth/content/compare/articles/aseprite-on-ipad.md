---
published: 2026-10-10
updated: 2027-01-01
---

# Aseprite on iPad: Free Browser Editor & 3 Apps

There's no official Aseprite app for iPad or iOS—[official](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) downloads are for Windows, macOS and Ubuntu only. With Xprite in Safari, open and save `.aseprite` files free using Apple Pencil or touch—no download, no in-app purchases.

Prefer a native App Store app? Pixquare, Resprite and Pixaki Pro all import `.aseprite` and support double-tap on Apple Pencil (Pixquare and Resprite also support squeeze on Apple Pencil Pro). Price isn't the only difference—the table compares the four editors feature by feature.

|                            | Xprite                        | Pixquare                            | Resprite                                  | Pixaki Pro                       |
| -------------------------- | ----------------------------- | ----------------------------------- | ----------------------------------------- | -------------------------------- |
| Price                      | 🆓 Free, no in-app purchases  | 💰 One-time, $24.99 for all devices | 💰 Subscription or one-time               | 💰 Intro is free, Pro is extra   |
| Platforms                  | ✅ Browser                    | ✅ iPhone, iPad, Mac                | ✅ iPhone, iPad, Android, Windows, Mac    | ⚠️ iPad only                     |
| Import `.aseprite`         | ✅ Opens directly             | ✅ Can keep the original format     | ⚠️ Converted to `.resprite`, with losses  | ✅ Yes                           |
| Export `.aseprite`         | ✅ Writes the original format | ✅ Yes                              | ⚠️ Some effects are lost                  | ✅ Keeps layers and cels         |
| Onion skin                 | ✅ Yes, plus tags             | ✅ Yes                              | ✅ Yes, plus clips                        | ✅ Yes, plus held frames         |
| Tilemaps                   | ✅ Editable                   | ✅ Can be animated                  | ⚠️ Yes, but imported ones can't be edited | —                                |
| Double-tap on Apple Pencil | ❌ No                         | ✅ Follows system settings          | ✅ Customizable                           | ✅ Yes                           |
| Squeeze                    | ❌ No                         | ✅ Opens a menu or the palette      | ✅ Customizable                           | —                                |
| Offline                    | ⚠️ Open once online first     | ✅ Projects stored on the device    | ✅ Projects stored on the device          | ✅ Projects stored on the device |
| Sync across devices        | ⚠️ Save files by hand         | ✅ iCloud sync                      | ⚠️ Export `.resprite` by hand             | ✅ iCloud sync                   |

## What Pixquare, Resprite and Pixaki do better

These three apps are strongest at Apple Pencil and finger input:

|          | Double-tap                                 | Squeeze                            | One finger                           |
| -------- | ------------------------------------------ | ---------------------------------- | ------------------------------------ |
| Pixquare | Follows system settings                    | Opens the tool menu or the palette | Pan, or switch frames and layers     |
| Resprite | 6 actions to choose from                   | Can be set to similar actions      | —                                    |
| Pixaki   | Supported on Apple Pencil (2nd generation) | —                                  | Current tool, eraser, pan or nothing |

Here are the details on controls and pricing:

- Pixquare: you can set the canvas so only the pencil draws. One finger then either pans or swipes between frames and layers. The iPhone-only version is $7.99; within 3 days of your first download, the all-devices version is $19.99.
- Resprite: double-tap can be set to eraser, eyedropper, previous tool, paint bucket, pencil or undo. Pressing past a pressure threshold triggers a second action, and brush size follows pressure. The trial exports every format without a watermark but has a daily limit; Premium removes the limit and adds color adjustments, advanced outlines, symmetry and custom fonts. Purchases don't carry over between app stores, but iPhone and iPad share one purchase under the same Apple Account. The Mac version needs a Mac with Apple silicon.
- Pixaki: the free Intro version is limited to 3 layers plus 1 reference layer, 8 frames and a 160 × 160 canvas. Pro unlocks `.aseprite` import and export, canvases up to 8192 px per side, and up to 2 MP in total. Projects stored in iCloud open on several devices, and you share them with others as `.pixaki` files.

All three also export PSD and video, which Xprite doesn't. Pixaki is also good for fine-tuning animation timing: drag the timeline left and right and the canvas follows. Set a frame to 2× its duration and you get one held frame. Durations follow the project's frame rate, so at 10 fps, 1× is 0.1 seconds and 3× is 0.3 seconds. Layers come in three kinds: animation, static and reference.

## When to use Xprite

If you move the same `.aseprite` file back and forth between a computer and an iPad and don't want to buy another editor, Xprite does the job. It runs in the browser, is free, and has no in-app purchases. When you open an 8-bit indexed or 16-bit grayscale project, the color mode stays the same, so you can keep drawing straight away. You can also import layered `.psd` files exported from Procreate directly in Safari, keep editing on iPad, and save as `.aseprite` (see [PSD to Aseprite](/compare/psd-to-aseprite/); Xprite still doesn't export PSD or video). It exports `.aseprite`, PNG, GIF, APNG and sprite sheets; JPEG and WebP depend on the browser.

![Xprite with example.aseprite open: layers and frames in the timeline at the bottom, and onion skin turned on](images/editor-with-aseprite-en.png)

In Xprite, Apple Pencil and fingers split the work: once it detects a pencil, the pencil draws and your finger pans. After you reload the page, use the pencil once more for it to switch again. This is the **Automatic: draw with fingers until a pen is used** setting under **Single-finger action** in **Edit → Preferences → Touch**, and you can pick a fixed option there instead. With **Pixel-perfect** turned on, Xprite also applies boundary hysteresis to stylus input so high-rate Apple Pencil strokes stay clean along pixel edges without accidental double pixels.

![The Touch page in Preferences, with Single-finger action set to Automatic: draw with fingers until a pen is used](images/touch-settings-en.png)

Without a keyboard, these help:

- Trackpad cursor mode: if you're drawing with a finger on iPhone or iPad without an Apple Pencil, toggle **Trackpad cursor** in the shortcut toolbar (or under **Single-finger action**). Drag to move the crosshair without blocking pixels, tap to place a pixel, or pause briefly before dragging to draw continuously.
- Spring tools: press and hold another tool on the tool rail to use it temporarily while drawing, then release to return to your previous tool.
- Gestures and haptic feedback: tap with two fingers to undo and with three fingers to redo; keep your fingers down to repeat. Pan, zoom, touch-and-hold color picking and optional **Haptic feedback for touch gestures** can all be configured in **Touch** preferences. See [Fingers and a pen](/help/#fingers-and-a-pen).
- Shortcut toolbar: turn it on in **View → Show → Shortcut Toolbar**. With a selection, the arrow buttons move it 1 pixel at a time, and **Constrain**, **From Center** and **Duplicate Drag** stand in for modifier keys. See [Shortcut toolbar](/help/#shortcut-toolbar).
- Add to Home Screen: in Safari, tap the Share button, then **Add to Home Screen**. After opening it once while online, you can draw offline. If it doesn't open offline, open it once more while online. See [Add to desktop and use offline](/help/#add-to-desktop-and-use-offline).
- Sharing: **File → Share...** packs the project into a link or QR code on your device, without uploading it anywhere. The other person opens a copy, so you can't edit together. If the project is too big, export a file instead.

![The shortcut toolbar along the left edge of the window, with arrow buttons and a button at the bottom for more icons](images/shortcut-toolbar-en.png)

Xprite has no settings for double-tap or squeeze, though. If you rely on those gestures, one of the three apps above is a better fit.

## How to bring `.aseprite` files to iPad

To edit the same project on a computer and an iPad:

```article-diagram
{
  "kind": "flow",
  "label": "One .aseprite file between a computer and an iPad",
  "steps": [
    {
      "label": "Import the project",
      "detail": "Open Xprite in Safari and import the .aseprite file. Layers and frames come in together."
    },
    {
      "label": "Edit layers and frames",
      "detail": "Keep drawing on the iPad, or adjust the animation."
    },
    {
      "label": "Save as .aseprite",
      "detail": "File → Save As → File Manager saves the file to this device."
    },
    {
      "label": "Copy it back to the computer",
      "detail": "Open it in your usual editor and keep working."
    }
  ]
}
```

Xprite opens `.ase` and `.aseprite` and keeps the following when it reads and writes them:

- Image layers, layer groups, tilemap layers and tilesets
- Frame durations in milliseconds
- Tag direction (forward, reverse, ping-pong, reverse ping-pong) and repeat count
- Slices

Xprite can't open files with a color depth other than 8, 16 or 32 bits, or files over the limits of 32,768 pixels per canvas side, 4,096 frames or 256 layers. When that happens, the project you have open isn't replaced.

**File → Save As** offers two places to save (steps in [Save and recover](/help/#save-and-recover)):

- File Manager: saves the file to this device. If the browser has no save dialog, the file is downloaded.
- Browser: the project only opens again in this browser on this device. Clearing site data also deletes its recovery backups.

![The Save As dialog, with Browser and File Manager side by side under Save destination](images/save-as-browser-or-files-en.png)

The other three apps each convert something when they import an `.aseprite` project:

- [Pixquare](https://docs.pixquare.art/pixquare-file/create-import): you can convert to `.px` on import or keep the original format. If you keep the original format, autosave, auto-backup and timelapse are turned off. Pixquare can also [export](https://docs.pixquare.art/pixquare-file/exporting) `.aseprite`.
- [Resprite](https://resprite.fengeon.com/docs/files/aseprite): projects are converted to `.resprite`, and some information is lost:
  - Frame durations are cut down to steps of 100 ms; anything shorter counts as 100 ms
  - Overlapping tags and tag repeat counts aren't kept, and reverse ping-pong becomes ping-pong
  - Indexed color becomes regular color, and palette color names are lost
  - Tilemaps in the `.aseprite` file can't be edited as maps
  - When you export back to `.aseprite`, Resprite tilemaps become plain pixels, live styles such as outlines and shadows aren't drawn into the image, and group opacity and blend modes aren't kept
- [Pixaki](https://pixaki.com/user-guide/export/): import and export need Pro, and exports keep layers and cels. Frame duration is the project frame rate × held frames, which differs from the millisecond durations `.aseprite` stores.

PNG, GIF and sprite sheets have no layers. They're fine for delivering finished work, but save a separate `.aseprite` copy of anything you'll keep editing. If you only need an animated image, see [Aseprite to GIF](/tools/viewer/#export-gif). To open a project on any desktop browser, see [Aseprite online editors](/compare/aseprite-online/).

## FAQ

### Is there an iPad version of Aseprite?

No. Official Aseprite downloads are only for Windows, macOS, and Ubuntu — there is no App Store Aseprite for iPad. On iPad you can open and edit `.aseprite` files in Safari with [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) (free browser editor), or use a native app such as Pixquare, Resprite, or Pixaki Pro.

### Is there Aseprite for iOS or iPhone?

No. There is no official Aseprite app for iOS or iPhone. Xprite is not Aseprite; it is a free browser-based alternative that runs in Safari on iPhone and iPad, so you can open a `.aseprite` project, edit it, and save it back without an App Store install. For a native iPhone app, see Pixquare or Resprite instead.

### Can I open `.aseprite` files on iPhone?

Yes. In Safari, open Xprite, import the `.aseprite` (or `.ase`) file, edit, then save it back to Files. Native apps (Pixquare, Resprite, and others) can also import `.aseprite`, sometimes with format conversion — compare the table above.

### Can I use Xprite without an `.aseprite` file?

Yes. You can start a new canvas and draw or animate right away, and import an `.ase` or `.aseprite` file whenever you have one.

---

To open a `.aseprite` file online, use the [Aseprite file viewer online](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) or [edit in Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) in Safari—import a project, then try undo, switching frames and saving.
