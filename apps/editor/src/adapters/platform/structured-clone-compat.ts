/** Load the structuredClone polyfill only in runtimes that lack native support. */
let structuredCloneReady: Promise<void> | null = null;

export function ensureStructuredClone(): Promise<void> | undefined {
  if (typeof globalThis.structuredClone === "function") return undefined;
  return (structuredCloneReady ??=
    // @ts-expect-error core-js subpath does not ship type declarations
    import("core-js/stable/structured-clone").then(() => undefined));
}
