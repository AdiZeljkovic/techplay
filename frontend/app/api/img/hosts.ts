import { STORAGE } from "@/lib/api";
import { picture } from "@/lib/picture";

/* The pictures our own server may read for a page: our storage, wherever this build keeps it (on a dev box that is a plain
   http address on the home network), and the stores and archives the catalogue's covers come from. Every other address, a
   private one above all, is refused. */
const OURS = new URL(STORAGE);
const HOSTS = new Set(["api-beta.techplay.gg", "cdn.mobygames.com", "images.igdb.com", "assets.nintendo.eu", "www.nintendo.com", "store-images.s-microsoft.com", "shared.akamai.steamstatic.com", "image.api.playstation.com", "media.rawg.io"]);

export function allowed(raw: string): URL | null {
  if (!/^https?:\/\//i.test(raw)) return null;
  try {
    const at = new URL(picture(raw) ?? raw);
    if (at.username || at.password) return null;
    if (at.origin === OURS.origin) return at.pathname.startsWith(OURS.pathname) ? at : null;
    return at.protocol === "https:" && !at.port && HOSTS.has(at.hostname) ? at : null;
  } catch { return null; }
}
