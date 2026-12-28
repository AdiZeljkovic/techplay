import { STORAGE } from "./api";

/* A picture from our own storage, cut to the width it is drawn at. Editors upload whole photographs, and a phone has no use for a
   megabyte of one. The way is Next's own /_next/image, so only its widths are allowed: 64, 128, 256, 384, 640, 750, 828, 1080, 1200,
   1920. Pictures from the stores are already sized by their own networks and stay as they are (see images in next.config.ts). */
const OWN = new Set([new URL(STORAGE).host, "api-beta.techplay.gg"]);
export function shot(src: string, w: number): string;
export function shot(src: string | null | undefined, w: number): string | undefined;
export function shot(src: string | null | undefined, w: number) {
  if (!src) return undefined;
  try { return OWN.has(new URL(src).host) ? `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75` : src; } catch { return src; }
}
