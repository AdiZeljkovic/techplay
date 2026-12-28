import { vivid } from "./game";

/* A cover that is not a poster (a wide store banner, a square logo) is never cut to fit: it stands whole in the poster's frame
   on a field of its own colour. Only those covers are read, so a page of thirty games costs a handful of small pictures. */
const deep = (c: string) => { const h = Number(/hsl\((\d+)/.exec(c)?.[1] ?? 262); const [sat, lum] = h < 42 || h >= 340 ? [42, 18] : h < 100 ? [30, 15] : h < 170 ? [34, 16] : h < 262 ? [38, 20] : [32, 20]; return `hsl(${h} ${sat}% ${lum}%)`; };
export const odd = (r: number) => r < 0.66 || r > 0.86;

export async function tone<T extends { cover?: string; r: number; tone?: string }>(items: T[]) {
  await Promise.all(items.map(async (g) => { if (g.cover && odd(g.r)) g.tone = deep(await vivid(g.cover)); }));
  return items;
}

/* The Game Database draws a game as a disc (2026-12-24), and a disc's rim is the colour of its own cover, as the genre discs on
   the front page are. The same table as ground() in lib/premiere.ts, kept here so the list's API route does not pull the whole
   front page in. Every cover is read once: vivid keeps what it has read. */
const field = (c: string) => { const h = Number(/hsl\((\d+)/.exec(c)?.[1] ?? 262); const [sat, lum] = h < 42 || h >= 340 ? [62, 29] : h < 100 ? [38, 21] : h < 170 ? [44, 23] : h < 262 ? [50, 30] : [42, 30]; return `hsl(${h} ${sat}% ${lum}%)`; };
export async function rim<T extends { cover?: string; rim?: string }>(items: T[]) {
  await Promise.all(items.map(async (g) => { if (g.cover) g.rim = field(await vivid(g.cover)); }));
  return items;
}
