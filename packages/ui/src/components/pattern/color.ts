export function normalizePatternColor(value: string): string | undefined {
  const match = /^#([0-9a-f]{6})$/i.exec(value.trim());
  return match ? `#${match[1].toLowerCase()}` : undefined;
}
