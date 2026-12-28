import sharp from "sharp";
import { api } from "@/lib/api";
import { clean } from "@/lib/format";
import { backdrop, vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";
import { getHouses, getStudios, getWorld, landName, type Crest } from "@/lib/studios";

/* What the Studios page shows of a house (2026-12-23, second round). Everything is read from the API as production reads it:
   the studio's record and the games it developed, with their ratings and pictures. Two things are added here: the colour a
   card stands on, taken from the studio's own picture or mark as everywhere on the site, and for the houses in the frame the
   pictures of a few more of their games, so the frame shows a studio and not one game. */

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : v ? [v] : []);
/* a studio is shown by its games, not by their re-releases */
const EDITION = /edition|bundle|collection|archives|soundtrack|\bpack\b|remaster|\bdlc\b|season pass|\bdemo\b|trilogy|anthology/i;
const ROMAN: Record<string, string> = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9" };
/* "Red Dead Redemption 2" and "Red Dead Redemption II" are one game */
const same = (n: string) => n.toLowerCase().replace(/\b(ii|iii|iv|v|vi|vii|viii|ix)\b/g, (m) => ROMAN[m]).replace(/[^a-z0-9]/g, "");

export type Game = { slug: string; name: string; cover: string };
/* The games a studio is rated best for. Only rated games count, each game once. An add-on is left out: one named after a
   game already taken ("God of War Ragnarok: Valhalla"), or named "<game> - <add-on>" when the game itself is on the record
   ("The Witcher 3: Wild Hunt - Blood and Wine"). */
function best(raw: any, n: number): Game[] {
  const seen: string[] = [], out: Game[] = [];
  const all = new Set(arr(raw?.developed).map((g) => same(clean(String(g.name ?? "")))));
  const rated = arr(raw?.developed).filter((g) => g.slug && g.cover_url && Number(g.rating) > 0 && !EDITION.test(String(g.name))).sort((a, b) => Number(b.rating) - Number(a.rating));
  for (const g of rated) {
    const name = clean(g.name), k = same(name), base = same(name.split(/:\s|\s[-\u2013]\s/)[0]), dash = name.split(/\s[-\u2013]\s/);
    if (seen.includes(k) || (base !== k && seen.includes(base)) || (dash.length > 1 && all.has(same(dash[0])))) continue;
    seen.push(k); out.push({ slug: g.slug as string, name, cover: g.cover_url as string });
    if (out.length === n) break;
  }
  return out;
}
/* a game's wide picture, as the game's own page shows it */
async function wide(slug: string) {
  const b = await api(`/games/${encodeURIComponent(slug)}/bundle`, 3600), g = b?.game;
  const pic = g ? backdrop(g.slug, arr(g.artworks), arr(b?.screenshots).filter((s) => typeof s !== "string")) : null;
  return pic?.src ? { src: pic.src as string, pos: (pic.pos ?? "50% 30%") as string, art: arr(g.artworks).some((a) => a.image === pic.src) } : null;
}

/* One reading of a picture: how bright it is, 0 to 1 (-1 when it could not be read, so nothing is ever swapped on a guess),
   and whether it is a logo on a plain black ground, which is not a picture of the game: most of its edge is pure black. */
const seen = new Map<string, { l: number; logo: boolean }>();
async function read(src: string) {
  const hit = seen.get(src);
  if (hit) return hit;
  try {
    const data = Buffer.from(await (await fetch(src, { cache: "no-store", signal: AbortSignal.timeout(5000) })).arrayBuffer());
    const n = 24, px = await sharp(data).resize(n, n, { fit: "fill" }).removeAlpha().raw().toBuffer();
    let t = 0, edge = 0, black = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 3;
      t += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      if (x < 2 || x >= n - 2 || y < 2 || y >= n - 2) { edge++; if (px[i] < 6 && px[i + 1] < 6 && px[i + 2] < 6) black++; }
    }
    const v = { l: t / (n * n) / 255, logo: black / edge >= 0.6 };
    seen.set(src, v);
    return v;
  } catch { return { l: -1, logo: false }; }
}
export const bare = async (src: string) => (await read(src)).logo;
/* A picture too dark to read on a cartridge's label, or a logo on black, gives way to another one of the same game: its key
   art first, then its screenshots. Only the game's own pictures from the record are used. */
export async function lit(slug: string, cur: { art: string; pos: string }) {
  const now = await read(cur.art);
  if (!now.logo && (now.l < 0 || now.l >= 0.12)) return cur;
  const b = await api(`/games/${encodeURIComponent(slug)}/bundle`, 3600), g = b?.game;
  const ok = (a: any) => a?.image && a.image !== cur.art && (a.width ?? 0) >= 800 && a.width / a.height >= 1.4 && a.width / a.height <= 2.4;
  const cands = [...arr(g?.artworks).filter(ok), ...arr(b?.screenshots).filter((x) => typeof x !== "string").filter(ok)].slice(0, 8);
  const scored = (await Promise.all(cands.map(async (a) => ({ src: a.image as string, ...(await read(a.image)) })))).filter((x) => x.l >= 0 && !x.logo);
  const pick = scored.find((x) => x.l >= 0.2) ?? [...scored].sort((x, y) => y.l - x.l)[0];
  return pick && (now.logo || pick.l > now.l + 0.04) ? { art: pick.src, pos: "50% 30%" } : cur;
}

/* The colour a studio's card stands on is the colour of its own mark. A black or white mark gives a quiet slate. */
const DULL = "hsl(262 34% 22%)", SLATE = "hsl(252 14% 24%)";
const late = (ms: number) => new Promise<string>((r) => setTimeout(() => r(DULL), ms));
async function hue(logo?: string) { const v = logo ? await Promise.race([vivid(logo), late(2500)]) : DULL; return v === DULL ? SLATE : ground(v); }
export const tinted = (items: Crest[]) => Promise.all(items.map(async (s) => ({ ...s, field: await hue(s.logo) })));
export type Tinted = Crest & { field: string };

/* A studio as the frame and the cartridges show it: its record, the picture of the game it is known for, the colour of that
   picture. A house comes with the game the list names; any other studio is shown by the best rated of its games that has a
   wide picture on record. */
type Seed = { slug: string; name: string; logo?: string; country: string; founded: string; art?: string | null; pos?: string; star?: { slug: string; name: string }; best?: { slug: string; name: string; cover?: string }[] };
async function rowOf(h: Seed) {
  const raw = (await api(`/studios/${h.slug}`, 3600))?.data;
  const games = raw ? best(raw, 8) : (h.best ?? []).map((g) => ({ slug: g.slug, name: g.name, cover: g.cover ?? "" })).filter((g) => g.cover);
  /* when the game a house is known for has no picture on record, the best rated of its games that has one stands in */
  let own = h.art && h.star ? { art: h.art, pos: h.pos ?? "50% 30%", star: h.star } : null;
  for (const g of own ? [] : games) { const p = await wide(g.slug); if (p) { own = { art: p.src, pos: p.pos, star: { slug: g.slug, name: g.name } }; break; } }
  if (own) { const p = await lit(own.star.slug, { art: own.art, pos: own.pos }); own = { ...own, art: p.art, pos: p.pos }; }
  /* "known" says the game is the one the house list names; a stand-in is only a game the studio made */
  return { slug: h.slug, name: h.name, logo: h.logo, country: h.country, founded: h.founded, art: own?.art ?? null, pos: own?.pos ?? "50% 30%", star: own?.star ?? h.star ?? { slug: "", name: "" }, known: Boolean(h.art), games, field: ground(await vivid(own?.art ?? games[0]?.cover ?? "")) };
}
type Row = Awaited<ReturnType<typeof rowOf>>;
/* Beside the studio's mark the frame shows the game the studio is known for and up to three more of its best rated games,
   each by its own wide picture. A game with key art goes before one that has only screenshots. */
const wallsOf = (lead: Row[], tries = 8) => Promise.all(lead.map(async (r) => {
  const found = (await Promise.all(r.games.filter((g) => same(g.name) !== same(r.star.name)).slice(0, tries).map(async (g) => { const p = await wide(g.slug); return p && p.src !== r.art ? { slug: g.slug, name: g.name, ...p } : null; }))).filter((x) => x !== null);
  const out: { slug: string; name: string; src: string; pos: string }[] = [];
  for (const x of [...found.filter((f) => f.art), ...found.filter((f) => !f.art)]) { if (!out.some((o) => o.src === x.src)) out.push({ slug: x.slug, name: x.name, src: x.src, pos: x.pos }); if (out.length === 3) break; }
  return out;
}));

export async function getRoster() {
  const [houses, lands] = await Promise.all([getHouses(), getWorld()]);
  const rows = await Promise.all(houses.map((h) => rowOf(h)));
  /* The frame holds the first five houses that have a picture. */
  const lead = rows.filter((r) => r.art).slice(0, 5);
  const walls = await wallsOf(lead);
  return { houses: rows.map(({ games: _g, ...r }) => ({ ...r, wall: walls[lead.findIndex((l) => l.slug === r.slug)] ?? [] })), lands: lands.map((l) => ({ iso: l.iso, name: l.name })) };
}

/* One country's page (/studios/country/jp): the Studios page held to that country. The frame holds the country's studios with
   the most games on record that have a picture, five at most; with fewer than three the page opens on its bar. The country's
   name is the site's own where it has one, the record's otherwise. Nothing here is chosen by hand. The API is asked for no more
   than the frame needs: five records first, then only the missing ones, and four games each for the pictures beside the mark.
   "down" says the list did not answer, which is not the same as a country with no studios. */
export async function getLand(iso: string, q: { sort?: string; search?: string }) {
  const ISO = iso.toUpperCase();
  const [top, first] = await Promise.all([getStudios({ country: ISO }), getStudios({ country: ISO, sort: q.sort, search: q.search })]);
  if (top.ok && !top.items.length) return null;
  const name = landName(ISO) ?? (top.items[0]?.country || ISO);
  const pool = top.items.slice(0, 8), lead: Row[] = [];
  for (let i = 0; lead.length < 5 && i < pool.length;) {
    const batch = pool.slice(i, i + (5 - lead.length)); i += batch.length;
    for (const r of await Promise.all(batch.map((s) => rowOf(s)))) if (r.art) lead.push(r);
  }
  const walls = lead.length >= 3 ? await wallsOf(lead, 4) : [];
  return {
    iso: ISO, name, down: !top.ok || !first.ok,
    houses: lead.length >= 3 ? lead.map(({ games: _g, ...r }, i) => ({ ...r, wall: walls[i] ?? [] })) : [],
    first: { items: await tinted(first.items), last: first.last },
  };
}
export type House = Awaited<ReturnType<typeof getRoster>>["houses"][number];
export type Land = Awaited<ReturnType<typeof getRoster>>["lands"][number];
