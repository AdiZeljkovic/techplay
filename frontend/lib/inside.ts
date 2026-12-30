/* An address that stays on this site, or null. A leading slash does not prove it: a browser drops tabs and line breaks from an
   address before it reads it, and takes "\" for "/", so "/\t/evil.example" and "/\evil.example" are both "//evil.example" by the
   time they are followed. So the address is read the way a browser reads it, and has to come out as ours. */
const HERE = "https://here.invalid";
export function inside(to: string | null | undefined): string | null {
  if (!to || to[0] !== "/") return null;
  try { const at = new URL(to, HERE); return at.origin === HERE ? at.pathname + at.search + at.hash : null; } catch { return null; }
}
