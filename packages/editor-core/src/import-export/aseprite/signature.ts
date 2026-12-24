export const ASEPRITE_MAGIC = 0xa5e0;
export const ASEPRITE_FRAME_MAGIC = 0xf1fa;
export const ASEPRITE_SIGNATURE_BYTES = 6;
export const ASEPRITE_MAGIC_OFFSET = 4;

/** Identifies the codec from a byte prefix; full decoding still validates the file. */
export function isAsepriteData(bytes: Uint8Array): boolean {
  if (bytes.byteLength < ASEPRITE_SIGNATURE_BYTES) return false;
  return (
    new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint16(
      ASEPRITE_MAGIC_OFFSET,
      true,
    ) === ASEPRITE_MAGIC
  );
}
