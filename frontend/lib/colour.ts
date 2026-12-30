import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { unstable_cache } from "next/cache";
import sharp from "sharp";

/* What is read off a picture: its colour, and where to look when it is cut to a slice.
   The reading goes through unstable_cache for a reason that does not show in development: a picture must not be kept in the data
   cache (it is megabytes), and a plain fetch with "no-store" inside a page turns that page from a stored one into one rendered for
   every visitor, and throws while it is being stored, so the colour would be the fallback everywhere. Inside unstable_cache the
   fetch is allowed and only the answer is kept, a dozen letters, across restarts. A picture never changes under its address. */
const MOST = 16e6;
export const open = async (src: string, ms = 5000) => {
  if (src.startsWith("/")) { if (src.includes("..")) throw new Error(`outside public/: ${src}`); return readFile(join(process.cwd(), "public", src)); }
  const r = await fetch(src, { cache: "no-store", signal: AbortSignal.timeout(ms) });
  if (!r.ok || !r.body || Number(r.headers.get("content-length") ?? 0) > MOST) throw new Error(`${r.status} for ${src}`);
  /* a server that does not say how big its file is, or says it wrong, is stopped at the same size */
  const parts: Uint8Array[] = []; let n = 0;
  for await (const x of r.body as unknown as AsyncIterable<Uint8Array>) { n += x.byteLength; if (n > MOST) throw new Error(`too big: ${src}`); parts.push(x); }
  return Buffer.concat(parts);
};
/* a small file can unpack to a picture that fills the memory */
const paint = (data: Buffer) => sharp(data, { limitInputPixels: 7e7 });

/* Six pictures are read at a time, whoever asks. A list of forty covers nobody had seen was forty downloads and forty decodes at
   once, and a crawler opens many such lists together: the same shape as the resizer that took the site down on 18.08.2026. The
   rest wait their turn; past four hundred waiting, a reading is refused and tried again in ten minutes (failed, below). What is
   already known never waits: this stands behind the cache, not in front of it. */
const ATONCE = 6, WAITING = 400, line: (() => void)[] = [];
let busy = 0;
async function turn<T>(run: () => Promise<T>): Promise<T> {
  if (busy < ATONCE) busy++;
  else { if (line.length >= WAITING) throw new Error("too many pictures waiting to be read"); await new Promise<void>((go) => line.push(go)); }
  /* the place is handed to whoever is next in line, so it is never free for a moment for a newcomer to take */
  try { return await run(); } finally { const next = line.shift(); if (next) next(); else busy--; }
}

/* Read once: this process keeps the answer, the cache on disk keeps it for the next one. A picture that could not be read gets the
   fallback and is tried again after ten minutes, not by every reader. */
export function once<T>(name: string, fallback: T, read: (src: string, ...more: number[]) => Promise<T>) {
  /* The cache names an answer by this function's text, the name and the address. The text is the same for all three readers now,
     so a reader whose answers should be thrown away needs a new name. */
  const kept = unstable_cache((src: string, ...more: number[]) => turn(() => read(src, ...more)), [name], { revalidate: false }), have = new Map<string, Promise<T>>(), failed = new Map<string, number>();
  return (src: string, ...more: number[]): Promise<T> => {
    if (!src) return Promise.resolve(fallback);
    const key = [src, ...more].join("|"), hit = have.get(key);
    if (hit) return hit;
    if (Date.now() - (failed.get(key) ?? 0) < 6e5) return Promise.resolve(fallback);
    const run = kept(src, ...more).catch(() => { have.delete(key); if (failed.size > 5000) failed.clear(); failed.set(key, Date.now()); return fallback; });
    if (have.size >= 20000) have.delete(have.keys().next().value!);
    have.set(key, run);
    return run;
  };
}

/* A story's own colour, strong enough to stand as a flat field behind white type. The average of a picture is mud, so this
   takes the hue its colourful pixels agree on (each weighted by how saturated and bright it is) and sets it deep. */
const DULL = "hsl(262 34% 22%)";
export const vivid = once("vivid", DULL, async (src) => {
  const px = await paint(await open(src)).resize(32, 32, { fit: "fill" }).removeAlpha().raw().toBuffer();
  let x = 0, y = 0, sat = 0, w = 0;
  for (let i = 0; i < px.length; i += 3) {
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255, hi = Math.max(r, g, b), d = hi - Math.min(r, g, b);
    if (d < 0.1) continue;
    const h = ((hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * Math.PI) / 3, s = d / hi, k = s * hi;
    x += Math.cos(h) * k; y += Math.sin(h) * k; sat += s * k; w += k;
  }
  if (!w) return DULL;
  const hue = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360), olive = hue > 38 && hue < 100;
  return `hsl(${hue} ${Math.round(Math.min(Math.max(sat / w, 0.42), olive ? 0.5 : 0.66) * 100)}% ${olive ? 22 : 29}%)`;
});

/* The picture's average, kept dark enough to carry white text. left < 1 looks only at that share from the left edge, for a panel
   that runs into the picture there */
export const tint = once("tint", "#131A2C", async (src, left = 1) => {
  const data = await open(src), m = left < 1 ? await paint(data).metadata() : null, from = m?.width && m.height ? await paint(data).extract({ left: 0, top: 0, width: Math.round(m.width * left), height: m.height }).toBuffer() : data;
  const px = await paint(from).resize(1, 1).removeAlpha().raw().toBuffer();
  const [a, b, c] = [px[0] / 255, px[1] / 255, px[2] / 255], hi = Math.max(a, b, c), lo = Math.min(a, b, c), d = hi - lo, l = (hi + lo) / 2;
  const h = d === 0 ? 0 : hi === a ? ((b - c) / d) % 6 : hi === b ? (c - a) / d + 2 : (a - b) / d + 4;
  const s = Math.min(Math.max(d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), 0.3), 0.6);
  return `hsl(${Math.round((h * 60 + 360) % 360)} ${Math.round(s * 100)}% 12%)`;
});

/* Where to look when a wide picture is cut to a tall slice: the busiest part of it, as an object-position */
export const look = once("look", "50% 50%", async (src, w = 164, h = 440) => {
  const data = await open(src.includes("s-microsoft.com") && !src.includes("?") ? `${src}?w=960` : src, 6000);
  const m = await paint(data).metadata(), full = (h * (m.width ?? 1)) / (m.height ?? 1);
  if (full <= w) return "50% 50%";
  const { info } = await paint(data).resize(w, h, { fit: "cover", position: sharp.strategy.attention }).toBuffer({ resolveWithObject: true });
  return `${Math.round(Math.min(100, Math.max(0, (-(info.cropOffsetLeft ?? 0) / (full - w)) * 100)))}% 50%`;
});

/* A card's ground: the hue of its picture, with the strength chosen per hue, so warm tones come out copper and not mud */
export const ground = (c: string) => { const h = Number(/hsl\((\d+)/.exec(c)?.[1] ?? 262); const [sat, lum] = h < 42 || h >= 340 ? [62, 29] : h < 100 ? [38, 21] : h < 170 ? [44, 23] : h < 262 ? [50, 30] : [42, 30]; return `hsl(${h} ${sat}% ${lum}%)`; };
