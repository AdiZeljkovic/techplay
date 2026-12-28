/* The API stores no image sizes, so the wall reads them from the first bytes of each cover.
   Prototype stand-in: once dimensions are stored with the game, this file goes away. */
const seen = new Map<string, number>();
const MIN = 0.62, MAX = 2.4;

function read(b: Buffer): [number, number] | null {
  if (b.length > 30 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const k = b.toString("latin1", 12, 16);
    if (k === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (k === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (k === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
    return null;
  }
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

export async function ratio(url?: string): Promise<number> {
  if (!url) return 0.75;
  const hit = seen.get(url);
  if (hit) return hit;
  try {
    const r = await fetch(url, { headers: { Range: "bytes=0-65535" }, cache: "no-store", signal: AbortSignal.timeout(4000) });
    const s = read(Buffer.from(await r.arrayBuffer()));
    if (s && s[0] > 0 && s[1] > 0) { const v = Math.min(MAX, Math.max(MIN, Math.round((s[0] / s[1]) * 1000) / 1000)); seen.set(url, v); return v; }
  } catch { /* a slow host only costs this cover its exact shape */ }
  return url.includes("igdb.com") ? 0.75 : 1.6;
}
