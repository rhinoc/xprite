---
published: 2026-10-10
updated: 2027-01-01
---

# Free Piskel alternatives for editing existing sprites

If you have a `.piskel` project and want to keep working on its layers, [Pixelorama](https://pixelorama.org/user_manual/Import) can import it directly. To draw on a phone or iPad, export a GIF or PNG sprite sheet from Piskel and open it in [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives). Xprite can't read `.piskel` files.

Piskel, Xprite and Pixelorama are all free and open source. The file you have and the one you need to deliver narrow the choice down.

| Editor | Cost | Opens `.piskel` | Reads and writes `.aseprite` | Animation |
| --- | --- | --- | --- | --- |
| Piskel | 🆓 Free and open source | ✅ Native format | ❌ No | ✅ Live FPS control |
| Xprite | 🆓 Free and open source | ❌ Export images first | ✅ Yes | ✅ Duration per frame |
| Pixelorama | 🆓 Free and open source | ✅ Direct import | ✅ Yes | ✅ Audio layers |

Piskel's code uses Apache-2.0. The Xprite editor uses GPL-2.0-only.

## When to stay with Piskel

An eight-frame walk cycle takes 0.8 seconds at 10 fps. Drag Piskel's speed slider down to 8 fps and the same walk takes a full second. You can watch the preview change as you draw.

To hold just the frame where the foot hits the ground, change that frame's duration in Xprite. Tags let you play the walk and idle loops separately in the same file.

[Piskel for Kids](https://www.piskelapp.com/faq) leaves out ads and social features. Piskel also offers [offline apps](https://www.piskelapp.com/download) for Windows, macOS and Linux. Xprite describes its usage analytics in its [privacy notice](/privacy/).

## How to move artwork from Piskel to Xprite

Download a `.piskel` copy first. Then choose one export based on what you need to keep.

- **Playback timing.** Export a GIF. In Xprite, choose **File → Open...** to put the frames on the timeline.
- **Translucent shadows.** Export a PNG sprite sheet. Choose **File → Import Sprite Sheet** and mark the bounds of one frame. Eight 16 × 16 frames in one row make a 128 × 16 sheet. Set the durations after import because the PNG carries no timing.
- **Separate layers.** Choose ZIP and check **Split by layers**. Rebuild the layer stack in Xprite. A GIF or a single sheet would merge the character and shadow.

If a game only needs a sheet, [GIF to Sprite Sheet](/tools/gif-to-sprite-sheet/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) generates a PNG and a JSON file with frame positions and durations.

## Editing a single pixel on a phone

[Piskel](https://github.com/piskelapp/piskel#mobiletablets) doesn't support phones or tablets. In Xprite, choose **Trackpad cursor with fingers**. Slide beside the drawing to aim and tap to paint at the crosshair. Hold the eraser on the toolbar to use it temporarily. Release to switch back. See [Fingers and a pen](/help/#fingers-and-a-pen).

Xprite can also read PSD and PSB files locally. For motion reference, import a clip your browser can decode at a frame rate you choose. To try a different light direction, generate a normal map and move the light in the preview.

For publishing drawings in a community gallery, [Pixilart](https://www.pixilart.com/features) puts the gallery and editor on the same site. Its onion skin shows the previous frame while you draw.

## FAQ

### What is the best free alternative to Piskel?

Pixelorama opens `.piskel` projects directly. Xprite handles `.aseprite` files on touchscreens. Both are free and open source.

### Can Xprite open `.piskel` files?

No. Export a GIF or PNG sprite sheet from Piskel first.

### Can Piskel open `.aseprite` files?

No. To keep drawing in Piskel, export a GIF or PNG from Aseprite.

### Does Piskel work on an iPad or phone?

Piskel doesn't officially support mobile devices. Xprite runs in a phone or tablet browser.

### Is Piskel still maintained?

Volunteers maintain Piskel. The [download page](https://www.piskelapp.com/download) gives no schedule for offline releases and recommends the web editor for the latest fixes.

---

[Open an animation in Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) or [preview an Aseprite file](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives). See [how Xprite works](/about/) and [other online Aseprite editors](/compare/aseprite-online/).
