#!/usr/bin/env python3
"""Derive the Fusion Pixel 10px face that sits on the Aseprite UI font's baseline.

Requires fonttools and brotli.

Aseprite's WOFF2 has a 10/14 em ascent; at the 14px UI size its capitals ink
rows -10..+1 around the baseline. Fusion Pixel 10px (1000 upm, 1100/300
metrics) inks Han glyphs about 1px higher at 14px, which makes mixed lines
taller with `line-height: normal` and pushes Han into the row above with a fixed
14px line.

The derived face moves every outline down 71 units (1px at 14px) and matches
Aseprite's line box (714/285, just under Aseprite's 320/448 and 128/448 em
ratios so neither rounding nor FreeType's hinted ceil/floor of the scaled
metrics can make the box taller than Aseprite's). Only the primary 14px
Aseprite role uses it; compact text and the text tool keep the official
10px-grid face, because 71 units is 0.71px at 10px.
"""

from pathlib import Path

from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

SHIFT = 71
ASCENT = 714
DESCENT = 285
FAMILY = "Fusion Pixel 10px Prop zh-Hans Xprite Aseprite"
POSTSCRIPT = "FusionPixel10pxPropzh-HansXpriteAseprite-Regular"

root = Path(__file__).resolve().parents[3]
fonts = root / "packages/ui/assets/fonts/fusion-pixel"
source = fonts / "fusion-10.woff2"
output = fonts / "fusion-10-aseprite.woff2"
ui_output = fonts / "fusion-10-aseprite-ui.woff2"
ranges_output = root / "packages/ui/src/base/theme/themes/aseprite/cjk-font-ranges.ts"


def collect_ui_codepoints(all_codepoints: set[int]) -> list[int]:
    chars = set("图")
    for locale in ("zh-CN.json", "ja.json", "ko.json"):
        path = root / "apps/editor/src/i18n/locales" / locale
        if path.exists():
            chars.update(path.read_text(encoding="utf-8"))
    news_dir = root / "apps/editor/src/components/workspace/home-view/news"
    if news_dir.exists():
        for path in sorted(news_dir.rglob("*.md")):
            chars.update(path.read_text(encoding="utf-8"))
    return sorted(cp for cp in (ord(ch) for ch in chars) if cp >= 0x20 and cp in all_codepoints)


def encode_delta_ranges(codepoints: list[int]) -> str:
    """Compact delta-encoded base-36 pairs (gap, length-1) for exact unicode-range reconstruction."""
    if not codepoints:
        return ""
    ranges: list[tuple[int, int]] = []
    start = end = codepoints[0]
    for cp in codepoints[1:]:
        if cp == end + 1:
            end = cp
        else:
            ranges.append((start, end))
            start = end = cp
    ranges.append((start, end))

    def to_b36(value: int) -> str:
        digits = "0123456789abcdefghijklmnopqrstuvwxyz"
        if value == 0:
            return "0"
        out: list[str] = []
        while value:
            value, rem = divmod(value, 36)
            out.append(digits[rem])
        return "".join(reversed(out))

    tokens: list[str] = []
    prev_end = -1
    for start, end in ranges:
        gap = start - (prev_end + 1)
        span = end - start
        tokens.append(f"{to_b36(gap)}.{to_b36(span)}" if span else to_b36(gap))
        prev_end = end
    return ",".join(tokens)

font = TTFont(source, recalcTimestamp=False)
charstrings = font["CFF "].cff.topDictIndex[0].CharStrings
glyph_set = font.getGlyphSet()
hmtx = font["hmtx"]
shifted = {}
for name in font.getGlyphOrder():
    pen = T2CharStringPen(hmtx[name][0], glyph_set)
    glyph_set[name].draw(TransformPen(pen, (1, 0, 0, 1, 0, -SHIFT)))
    original = charstrings[name]
    shifted[name] = pen.getCharString(
        private=original.private, globalSubrs=original.globalSubrs
    )
for name, charstring in shifted.items():
    charstrings[name] = charstring
top_dict = font["CFF "].cff.topDictIndex[0]
top_dict.recalcFontBBox()
head = font["head"]
head.xMin, head.yMin, head.xMax, head.yMax = (round(value) for value in top_dict.FontBBox)

# Keep the vertical-layout origin (top side bearing + yMax) unchanged.
if "vmtx" in font:
    vmtx = font["vmtx"]
    for name, (advance, top) in list(vmtx.metrics.items()):
        vmtx.metrics[name] = (advance, top + SHIFT)

hhea = font["hhea"]
hhea.ascent, hhea.descent, hhea.lineGap = ASCENT, -DESCENT, 0
os2 = font["OS/2"]
os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = ASCENT, -DESCENT, 0
os2.usWinAscent, os2.usWinDescent = ASCENT, DESCENT
if os2.version >= 2:
    os2.sxHeight -= SHIFT
    os2.sCapHeight -= SHIFT

# OFL 1.1: name the modified version distinctly (upstream reserves no names).
names = font["name"]
for record in list(names.names):
    if record.nameID in (1, 4, 16):
        names.setName(
            FAMILY if record.nameID != 4 else f"{FAMILY} Regular",
            record.nameID,
            record.platformID,
            record.platEncID,
            record.langID,
        )
    elif record.nameID == 3:
        names.setName(
            f"{POSTSCRIPT};{record.toUnicode().split(';')[-1]}",
            3,
            record.platformID,
            record.platEncID,
            record.langID,
        )
    elif record.nameID == 6:
        names.setName(POSTSCRIPT, 6, record.platformID, record.platEncID, record.langID)
font["CFF "].cff.fontNames = [POSTSCRIPT]
top_dict.FullName = f"{FAMILY} Regular"
top_dict.FamilyName = FAMILY

font.flavor = "woff2"
font.save(output)
print(f"{output.relative_to(root)}: {output.stat().st_size} bytes")

all_codepoints = set(font.getBestCmap().keys())
ui_codepoints = collect_ui_codepoints(all_codepoints)
ui_font = TTFont(output, recalcTimestamp=False)
subsetter = Subsetter(options=Options(layout_features="*"))
subsetter.populate(unicodes=ui_codepoints)
subsetter.subset(ui_font)
ui_font.flavor = "woff2"
ui_font.save(ui_output)
print(
    f"{ui_output.relative_to(root)}: {ui_output.stat().st_size} bytes "
    f"({len(ui_codepoints)}/{len(all_codepoints)} glyphs)"
)

encoded = encode_delta_ranges(ui_codepoints)
ranges_ts = f"""// Generated by scripts/fixtures/assets/build-aseprite-cjk-font.py. Do not edit by hand.
const MAX_UNICODE_CODEPOINT = 0x10ffff;
const UI_DELTA_RANGES = "{encoded}";

function formatRange(start: number, end: number): string {{
  const s = start.toString(16).toUpperCase();
  return start === end ? `U+${{s}}` : `U+${{s}}-${{end.toString(16).toUpperCase()}}`;
}}

/**
 * Build disjoint CSS unicode-range descriptors for the compact UI CJK subset and its
 * full-font complement so startup only downloads the ~45 KB UI subset while rare glyphs
 * still fall back seamlessly to the full face.
 */
export function buildAsepriteCjkUnicodeRanges(): {{ ui: string; ext: string }} {{
  const uiParts: string[] = [];
  const extParts: string[] = [];
  let cursor = 0;
  for (const token of UI_DELTA_RANGES.split(",")) {{
    const dot = token.indexOf(".");
    const gap = Number.parseInt(dot === -1 ? token : token.slice(0, dot), 36);
    const span = dot === -1 ? 0 : Number.parseInt(token.slice(dot + 1), 36);
    const start = cursor + gap;
    const end = start + span;
    if (start > cursor) extParts.push(formatRange(cursor, start - 1));
    uiParts.push(formatRange(start, end));
    cursor = end + 1;
  }}
  if (cursor <= MAX_UNICODE_CODEPOINT) extParts.push(formatRange(cursor, MAX_UNICODE_CODEPOINT));
  return {{ ui: uiParts.join(","), ext: extParts.join(",") }};
}}
"""
ranges_output.write_text(ranges_ts, encoding="utf-8")
print(f"{ranges_output.relative_to(root)}: {ranges_output.stat().st_size} bytes")
