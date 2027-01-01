---
published: 2026-10-23
updated: 2027-01-01
---

# How to fix the grid in AI pixel art

Zoom in on a character’s eye. The pupil fills an 8 × 8 block, the next block is 7 pixels wide and the one after that is 9. Shrink the whole image to one eighth of its size and a one-cell eyelid can disappear.

If you can still pick out rows of blocks, [Fix AI Pixel Art](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) can estimate where the cells start and turn each one into a single pixel. For a photo or painting, choose the output size in [Image to Pixel Art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). Both tools run in your browser and are part of Xprite, a free and open source editor.

## Why nearest neighbor misses thin lines

Enlarge a 32 × 32 sprite to 256 × 256 with nearest neighbor and every pixel becomes an 8 × 8 square. Shrinking it back is easy. A sample taken anywhere inside a square gives the same color.

Crop a few columns off one side or vary the width of the blocks and a sample can land in the background beside a line. [Grid recovery](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) estimates both the spacing and the starting point of the cells before choosing their colors. If the cells around one eye are twice the size of those around the other, a single grid won’t fit both.

## Measure a row of cells

1. Open a PNG, JPEG or WebP in [Fix AI Pixel Art](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). Select **Fix pixel art**, leave **Automatic grid** on and compare the eyes, hair tips and outline with the original.
2. If the spacing looks wrong, measure several cells in a row. Five cells across 40 source pixels give a width of 8. Measure vertically too. Turn off **Automatic grid** and enter **Cell width** and **Cell height**.
3. Once the lines hold together, try **Limit colors** or pick a palette. Turn off **Keep original dimensions** to export a PNG at one pixel per cell.
4. Choose **Edit more** to open the [Xprite editor](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). **Edit → FX → Clean Pixels...** can remove stray pixels and clean up double corners. Check the highlights in the eyes afterward. A deliberate dot can be just as isolated as a speck of noise.

## When the image has no grid

[Image to Pixel Art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) offers conversion methods including PixelOE and Kuwahara 2-Means. On devices with WebGPU, **AI redraw (Local)** can also run XPixel-v5 on the device. Redrawing can change the face or silhouette, so try grid recovery first if those lines matter.

## FAQ

### Does Fix AI Pixel Art use a generative model?

[Grid recovery](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) works from the colors in the source image. AI redraw is available separately in Image to Pixel Art.

### Can it fix every AI sprite?

No. If the spacing changes across the image, even a manually measured grid may leave gaps to redraw.

### How does this differ from nearest-neighbor downscaling?

Nearest neighbor samples according to the output size. Grid recovery first looks for the positions of the blocks in the source.

### Does the tool upload the image?

No. Processing runs in your browser.

### Can Aseprite open the result?

Yes. Open the exported PNG or save a layered `.aseprite` project from [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) after editing.

### Which tool converts a photo to pixel art?

Use [Image to Pixel Art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) to choose a new pixel size and palette for a photo or illustration.

### What is “fake” or “pseudo” pixel art?

It looks like a sprite at a distance. Up close, the blocks vary in size or fade into one another along the edges.

### Can the tool snap pixels to a grid?

Yes, when the blocks repeat often enough to measure. Each recovered cell becomes one output pixel before any enlargement.

---

[Fix AI Pixel Art](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Open the editor](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Image to Pixel Art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [What Xprite is](/about/)
