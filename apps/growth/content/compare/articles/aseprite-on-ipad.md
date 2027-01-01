---
published: 2026-10-10
updated: 2027-01-01
---

# How to edit Aseprite files on an iPad

There's no official iPad app on [Aseprite's download list](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite). To pick up a drawing on your iPad, open [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) in Safari and choose **File → Open...**. Select an `.ase` or `.aseprite` file in Files. Xprite is free and open source, with no account or installation required.

Suppose a foot lifts too soon in a walk cycle. Add 50 milliseconds to the frame where the foot touches the ground. A GIF will show the change. To adjust the shadow on its own layer later, save a copy as `.aseprite`.

![Xprite with example.aseprite open: layers and frames in the timeline at the bottom, and onion skin turned on](images/editor-with-aseprite-en.png)

## What the iPad apps keep on import

| Editor | Xprite | Pixquare | Resprite | Pixaki Pro |
| --- | --- | --- | --- | --- |
| Cost | 🆓 Free and open source | 💰 One-time purchase | 💰 Subscription or one-time purchase | 💰 Paid app |
| Opening `.aseprite` | ✅ Layers, tags and frame durations | ✅ Can keep the original format | ⚠️ Converts to `.resprite` | ✅ Layers and frames |
| Saving `.aseprite` | ✅ Save As | ✅ Export | ⚠️ Exports a copy | ✅ Layers and cels |
| Offline use | ⚠️ First launch online | ✅ Local projects | ✅ Local projects | ✅ Local projects |
| Sync across devices | ⚠️ Save a file manually | ✅ iCloud | ⚠️ Export manually `.resprite` | ✅ iCloud |
| Apple Pencil double-tap | ❌ | ✅ | ✅ | ✅ |
| Apple Pencil Pro squeeze | ❌ | ✅ | ✅ | — |

[Pixquare](https://docs.pixquare.art/pixquare-file/create-import) lets you keep the original format, but that turns off autosave, automatic backups and time-lapse recording. To use those features, convert to `.px` first and [export](https://docs.pixquare.art/pixquare-file/exporting) an `.aseprite` copy when you're done.

[Resprite](https://resprite.fengeon.com/docs/files/aseprite) converts frame durations to its own timeline and tags to clips. Clips can't overlap, and repeat counts are lost. If two tags share a frame, check the cut between them after import.

[Pixaki Pro](https://pixaki.com/user-guide/export/) lets you hold a drawing for several frames. At 10 fps, a drawing held for three frames stays on screen for 0.3 seconds. You can also export a QuickTime movie.

## Drawing with Apple Pencil and touch

By default, one finger draws until you use Apple Pencil on the canvas. Then one finger pans. To pan from the start, go to **Edit → Preferences → Touch** and change the single-finger action.

![The Touch page in Preferences, with Single-finger action set to Automatic: draw with fingers until a pen is used](images/touch-settings-en.png)

Zoom in and trace a row of pixels with the pencil tool. Near the edge of a cell, a slight wobble can leave a dot in the next row. With **Pixel-perfect** on, the pen has to cross the edge by about a quarter of a pixel before the stroke moves into the next cell.

Without a pen, choose **Trackpad cursor with fingers**. Slide a finger beside the drawing to move the crosshair. Tap to place a dot there, or hold still for about 160 ms and slide to draw a line.

- Hold the eraser on the toolbar with one finger and erase with the pen. Lifting your finger brings the previous tool back.
- Tap with two fingers to undo or three to redo. [Touch gestures](/help/#fingers-and-a-pen) can give haptic feedback if the device and browser support it.
- Tap the right arrow in the [shortcut toolbar](/help/#shortcut-toolbar) to move a selection one pixel to the right.

![The shortcut toolbar along the left edge of the window, with arrow buttons and a button at the bottom for more icons](images/shortcut-toolbar-en.png)

Pixquare, Resprite and Pixaki recognize a double-tap on the Pencil barrel. A squeeze of Apple Pencil Pro can open the palette in [Pixquare](https://docs.pixquare.art/interface-and-gestures/gestures-and-quick-actions) or the radial menu in [Resprite](https://resprite.fengeon.com/docs/drawing/gesture). Xprite has no controls for either gesture.

## Taking the file back to your computer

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

Choose **File Manager** in **Save As**. If Safari downloads the file, look in Downloads. Copy it to your computer and check the layers and timing before replacing the original.

![The Save As dialog, with Browser and File Manager side by side under Save destination](images/save-as-browser-or-files-en.png)

**Browser** keeps the project on this iPad. Xprite can automatically reopen several saved document tabs in the same browser. Clearing site data removes those projects and their [recovery copies](/help/#save-and-recover).

For a sketch from Procreate, export a PSD and follow [PSD to Aseprite](/compare/psd-to-aseprite/). Before traveling, [add Xprite to the Home Screen](/help/#add-to-desktop-and-use-offline), open it once online and check that it opens offline.

## FAQ

### Is there an iPad version of Aseprite?

No. Aseprite ships desktop apps for Windows, macOS and Ubuntu. Pixquare, Resprite and Pixaki Pro can import Aseprite projects on iPad.

### Is there Aseprite for iOS or iPhone?

No. On iPhone, Safari can run Xprite. Pixquare and Resprite also have iPhone apps.

### Can you open `.aseprite` files on iPhone?

Yes. Choose **File → Open...** in Xprite, select the project in Files and use **Save As → File Manager** to save a copy.

### Can you use Xprite without an `.aseprite` file?

Yes. Create a canvas, draw the first frame and add more frames on the timeline.

---

[Preview the project](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) or [edit it in Safari](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad). For a finished animation, [export a GIF](/tools/viewer/#export-gif). For other browsers, see [Aseprite online editors](/compare/aseprite-online/).
