import type { Plugin } from "vite";

const CURSOR_RAW_SVG_PATTERN =
  /[\\/]packages[\\/]ui[\\/]assets[\\/]cursors[\\/]aseprite[\\/][^?]+\.svg\?raw$/;
const RECT_PATTERN =
  /<rect\s+x="(\d+)"\s+y="(\d+)"\s+width="(\d+)"\s+height="(\d+)"\s+fill="([^"]+)"\s*\/>/g;

function shortenHexColor(color: string): string {
  const match = /^#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3$/i.exec(color);
  return match ? `#${match[1]}${match[2]}${match[3]}` : color;
}

/**
 * Compact pixel-grid cursor SVGs into pixel-identical `<path>` runs at bundle time while
 * leaving source cursor files and their provenance metadata intact on disk.
 */
function compactCursorSvg(source: string): string {
  const widthMatch = /\bwidth="(\d+)"/.exec(source);
  const heightMatch = /\bheight="(\d+)"/.exec(source);
  if (!widthMatch || !heightMatch) return source;

  // Fall back unchanged if a cursor ever uses non-rect geometry or extra attributes.
  const stripped = source
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<title>[\s\S]*?<\/title>/g, "")
    .replace(/<metadata>[\s\S]*?<\/metadata>/g, "");
  if (/<(?:path|circle|ellipse|polygon|polyline|line|image|use)\b/.test(stripped)) return source;

  const byFill = new Map<string, Map<number, number[]>>();
  let rectCount = 0;
  for (const match of stripped.matchAll(RECT_PATTERN)) {
    rectCount++;
    const x = Number(match[1]);
    const y = Number(match[2]);
    const rectWidth = Number(match[3]);
    const rectHeight = Number(match[4]);
    const fill = shortenHexColor(match[5]);
    let rows = byFill.get(fill);
    if (!rows) {
      rows = new Map();
      byFill.set(fill, rows);
    }
    for (let dy = 0; dy < rectHeight; dy++) {
      let row = rows.get(y + dy);
      if (!row) {
        row = [];
        rows.set(y + dy, row);
      }
      for (let dx = 0; dx < rectWidth; dx++) row.push(x + dx);
    }
  }
  const totalRects = (stripped.match(/<rect\b/g) ?? []).length;
  if (rectCount === 0 || rectCount !== totalRects) return source;

  let paths = "";
  for (const [fill, rows] of byFill) {
    let data = "";
    const sortedRows = [...rows.entries()].sort((left, right) => left[0] - right[0]);
    for (const [y, xs] of sortedRows) {
      xs.sort((left, right) => left - right);
      let index = 0;
      while (index < xs.length) {
        const start = xs[index];
        let end = start + 1;
        while (index + 1 < xs.length && xs[index + 1] <= end) {
          index++;
          if (xs[index] === end) end++;
        }
        const span = end - start;
        data += `M${start} ${y}h${span}v1h-${span}z`;
        index++;
      }
    }
    paths += `<path fill="${fill}" d="${data}"/>`;
  }
  const width = widthMatch[1];
  const height = heightMatch[1];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${paths}</svg>`;
}

export function compactCursorSvgs(): Plugin {
  return {
    name: "xprite-compact-cursor-svgs",
    enforce: "post",
    transform(code: string, id: string) {
      if (!CURSOR_RAW_SVG_PATTERN.test(id)) return null;
      const prefix = "export default ";
      const trimmed = code.trim();
      if (!trimmed.startsWith(prefix)) return null;
      const literal = trimmed.slice(prefix.length).replace(/;$/, "");
      let raw: unknown;
      try {
        raw = JSON.parse(literal);
      } catch {
        return null;
      }
      if (typeof raw !== "string") return null;
      const compacted = compactCursorSvg(raw);
      if (compacted === raw) return null;
      return { code: `${prefix}${JSON.stringify(compacted)};`, map: null };
    },
  };
}
