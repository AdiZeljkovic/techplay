import { STORAGE } from "./api";

/* A picture cut to the width it is drawn at: nobody needs a megabyte for a thumbnail.
   Ours (uploads, and files in public/) go through Next's own /_next/image, so only its widths are allowed: 64, 128, 256, 384, 640,
   750, 828, 1080, 1200, 1920. Pictures from the stores never do (see images in next.config.ts); those that offer smaller sizes under
   their own address are asked for one, the rest stay as they are. An upload is a file under /storage/: that folder is the one remote place the resizer may read. */
const OWN = new Set([new URL(STORAGE).host, "api-beta.techplay.gg"]);
const LOCAL = /^\/(?!\/|_next\/|api\/|og\/|storage\/)[^?#]+\.(?:png|jpe?g|webp)$/i;
const cut = (src: string, w: number) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;

function store(at: URL, src: string, w: number) {
  switch (at.host) {
    case "images.igdb.com": return w > 1280 ? src : src.replace(/\/t_(?:original|1080p|720p|screenshot_huge)\//, w <= 400 ? "/t_screenshot_med/" : w <= 750 ? "/t_screenshot_big/" : "/t_720p/");
    case "shared.akamai.steamstatic.com": return w <= 750 ? src.replace(".1920x1080.", ".600x338.") : src;
    case "store-images.s-microsoft.com": at.searchParams.set("q", "80"); at.searchParams.set("w", String(w)); return at.href;
    case "image.api.playstation.com": at.searchParams.set("w", String(w)); return at.href;
    default: return src;
  }
}

export function shot(src: string, w: number): string;
export function shot(src: string | null | undefined, w: number): string | undefined;
export function shot(src: string | null | undefined, w: number) {
  if (!src) return undefined;
  if (LOCAL.test(src)) return cut(src, w);
  try { const at = new URL(src); return OWN.has(at.host) && at.pathname.startsWith("/storage/") ? cut(src, w) : store(at, src, w); } catch { return src; }
}
