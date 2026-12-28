import { STORAGE } from "./api";

/* A picture somebody uploaded, at an address a browser can reach. Laravel's asset() builds the address from the host that asked,
   and the server asks over 127.0.0.1: there the path is right and only the origin is wrong. A bare "giveaways/x.jpg" is a path
   inside the storage and needs the whole base. */
export function picture(u?: string | null): string | null {
  if (!u) return null;
  if (!/^https?:/.test(u)) return STORAGE + u.replace(/^\/?(?:storage\/)?/, "");
  try { const at = new URL(u); return at.hostname === "localhost" || at.hostname === "127.0.0.1" ? new URL(STORAGE).origin + at.pathname : u; } catch { return u; }
}
