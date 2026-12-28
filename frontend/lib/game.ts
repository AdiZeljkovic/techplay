import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { api, SITE } from "./api";
import { clean, dayKey, shortDate } from "./format";
import { card, story, TAG, type GameCard } from "./games";
import { ratio } from "./shape";
import v5 from "./v5-seed.json";

const V = v5 as any;
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : v ? [v] : []);
const tints = new Map<string, string>();

/* The page takes its colour from the game: the picture's average, kept dark enough to carry white text. left < 1 looks only at that share from the left edge, for a panel that runs into the picture there */
/* A story's own colour, strong enough to stand as a flat field behind white type. The average of a picture is mud, so this
   takes the hue its colourful pixels agree on (each weighted by how saturated and bright it is) and sets it deep. */
const vivids = new Map<string, string>();
export async function vivid(src: string) {
  const dull = "hsl(262 34% 22%)";
  if (!src) return dull;
  const hit = vivids.get(src);
  if (hit) return hit;
  try {
    const data = src.startsWith("/") ? await readFile(join(process.cwd(), "public", src)) : Buffer.from(await (await fetch(src, { cache: "no-store", signal: AbortSignal.timeout(5000) })).arrayBuffer());
    const px = await sharp(data).resize(32, 32, { fit: "fill" }).removeAlpha().raw().toBuffer();
    let x = 0, y = 0, sat = 0, w = 0;
    for (let i = 0; i < px.length; i += 3) {
      const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255, hi = Math.max(r, g, b), d = hi - Math.min(r, g, b);
      if (d < 0.1) continue;
      const h = ((hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * Math.PI) / 3, s = d / hi, k = s * hi;
      x += Math.cos(h) * k; y += Math.sin(h) * k; sat += s * k; w += k;
    }
    if (!w) return dull;
    const hue = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360), olive = hue > 38 && hue < 100;
    const out = `hsl(${hue} ${Math.round(Math.min(Math.max(sat / w, 0.42), olive ? 0.5 : 0.66) * 100)}% ${olive ? 22 : 29}%)`;
    vivids.set(src, out);
    return out;
  } catch { return dull; }
}

export async function tint(src: string, left = 1) {
  if (!src) return "#131A2C";
  const key = left < 1 ? `${src}#${left}` : src, hit = tints.get(key);
  if (hit) return hit;
  try {
    const data = src.startsWith("/") ? await readFile(join(process.cwd(), "public", src)) : Buffer.from(await (await fetch(src, { cache: "no-store", signal: AbortSignal.timeout(5000) })).arrayBuffer());
    const m = left < 1 ? await sharp(data).metadata() : null, from = m?.width && m.height ? await sharp(data).extract({ left: 0, top: 0, width: Math.round(m.width * left), height: m.height }).toBuffer() : data;
    const px = await sharp(from).resize(1, 1).removeAlpha().raw().toBuffer();
    const [a, b, c] = [px[0] / 255, px[1] / 255, px[2] / 255], hi = Math.max(a, b, c), lo = Math.min(a, b, c), d = hi - lo, l = (hi + lo) / 2;
    const h = d === 0 ? 0 : hi === a ? ((b - c) / d) % 6 : hi === b ? (c - a) / d + 2 : (a - b) / d + 4;
    const s = Math.min(Math.max(d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), 0.3), 0.6);
    const out = `hsl(${Math.round((h * 60 + 360) % 360)} ${Math.round(s * 100)}% 12%)`;
    tints.set(key, out);
    return out;
  } catch { return "#131A2C"; }
}

/* Where to look when a wide picture is cut to a tall slice: the busiest part of it, as an object-position */
const looks = new Map<string, string>();
export async function look(src: string, w = 164, h = 440) {
  const hit = looks.get(src);
  if (hit) return hit;
  try {
    const small = src.includes("s-microsoft.com") && !src.includes("?") ? `${src}?w=960` : src;
    const data = src.startsWith("/") ? await readFile(join(process.cwd(), "public", src)) : Buffer.from(await (await fetch(small, { cache: "no-store", signal: AbortSignal.timeout(6000) })).arrayBuffer());
    const m = await sharp(data).metadata(), full = (h * (m.width ?? 1)) / (m.height ?? 1);
    if (full <= w) return "50% 50%";
    const { info } = await sharp(data).resize(w, h, { fit: "cover", position: sharp.strategy.attention }).toBuffer({ resolveWithObject: true });
    const out = `${Math.round(Math.min(100, Math.max(0, (-(info.cropOffsetLeft ?? 0) / (full - w)) * 100)))}% 50%`;
    looks.set(src, out);
    return out;
  } catch { return "50% 50%"; }
}

/* Key art made to sit behind a title beats a screenshot; banners and box art do not survive being stretched */
export function backdrop(slug: string, art: any[], shots: any[]) {
  const own = V.stage.find((s: any) => s.slug === slug);
  if (own) return { src: own.src as string, pos: own.pos as string, tint: own.tint as string };
  /* A small artwork is as often a logo card as key art, so a full-size screenshot wins over it */
  const wide = (a: any) => a.width / a.height >= 1.4 && a.width / a.height <= 2.4;
  const fit = art.filter((a) => a.width >= 1280 && wide(a)).sort((a, b) => b.width - a.width);
  const big = fit.find((a) => a.width >= 1920), shot = shots.find((s) => (s.width ?? 0) >= 1280);
  const src = big?.image ?? shot?.image ?? fit[0]?.image ?? shots.find((s) => (s.width ?? 0) >= 800)?.image ?? null;
  return src ? { src: src as string, pos: "50% 30%", tint: "" } : null;
}

const sized = async (l: GameCard[]) => { await Promise.all(l.map(async (g) => { g.r = await ratio(g.cover); })); return l; };

export async function getGame(slug: string) {
  const b = await api(`/games/${encodeURIComponent(slug)}/bundle`, 600);
  const g = b?.game;
  if (!g?.slug) return null;
  const c = card(g);
  const today = new Date().toISOString().slice(0, 10), day = g.released ? dayKey(new Date(g.released)) : "";
  const soon = !!day && day > today;
  const shots = arr(b.screenshots).map((s) => (typeof s === "string" ? { image: s, width: 1280, height: 720 } : s)).filter((s) => s.image);
  const art = arr(g.artworks);
  const hero = backdrop(g.slug, art, shots);
  const amb = hero?.tint || await tint(hero?.src ?? c.cover ?? "");
  const paras = story(g.description);
  const studios = arr(g.studios);
  const firm = (name: string, role: string) => { const low = name.toLowerCase(), s = studios.find((x) => x.role === role && (String(x.name).toLowerCase() === low || low.startsWith(String(x.name).toLowerCase()))); return { name: clean(name), href: s ? `${SITE}/studios/${s.slug}` : undefined, logo: (s?.logo_url ?? undefined) as string | undefined }; };
  const devs = arr(g.developers).slice(0, 2).map((n) => firm(n, "developer")), pubs = arr(g.publishers).slice(0, 2).map((n) => firm(n, "publisher"));
  const t = g.time_to_beat;
  /* A pace above a thousand hours is one player's idle timer, not a length */
  const beat = t ? ([["Rushed", "main story only", t.hastily], ["Normally", "story and some extras", t.normally], ["Completionist", "everything in it", t.completely]] as [string, string, number][]).filter((x) => x[2] > 0 && x[2] < 1000) : [];
  const mp = g.multiplayer ?? {};
  const together = [mp.onlinemax > 1 ? `Online, up to ${mp.onlinemax}` : "", mp.onlinecoop ? "Online co-op" : "", mp.offlinecoop ? "Couch co-op" : "", mp.lancoop ? "LAN co-op" : "", mp.splitscreen ? "Split screen" : "", mp.campaigncoop ? "Campaign co-op" : "", mp.dropin ? "Drop-in" : ""].filter(Boolean);
  const groups: Record<string, string[]> = {}, needs: Record<string, string[]> = {};
  for (const a of arr(g.attributes)) { const box = /minimum|required|driver|video|sound|recommended/i.test(a.attribute_category_name) ? needs : groups; (box[a.attribute_category_name] ??= []).push(a.attribute_name); }
  const media = [
    ...arr(g.videos).slice(0, 3).flatMap((u) => { const id = String(u).match(/(?:v=|youtu\.be\/)([\w-]{11})/)?.[1]; return id ? [{ video: id, src: `https://i.ytimg.com/vi/${id}/sddefault.jpg`, thumb: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, r: 1.78 }] : []; }),
    ...shots.slice(0, 12).map((s) => ({ video: "", src: s.image as string, thumb: (s.thumbnail_image ?? s.image) as string, r: s.width && s.height ? Math.min(2.4, Math.max(.62, s.width / s.height)) : 1.78 })),
    /* Artworks are often logo cards, so they only fill a gallery that is short of screenshots */
    ...art.filter((a) => a.width / a.height >= 1.2 && a.width / a.height <= 2.4).slice(0, shots.length < 4 ? 4 - shots.length : 0).map((a) => ({ video: "", src: a.image as string, thumb: (a.thumbnail_image ?? a.image) as string, r: Math.max(.62, a.width / a.height) })),
  ];
  const cs = g.critic_scores ?? {};
  const line = (x: any) => ({ slug: x.slug as string, name: clean(x.name), cover: (x.cover_url ?? undefined) as string | undefined, year: x.released ? String(x.released).slice(0, 4) : "" });
  const series = [...arr(b.series).map(line), line(g)].filter((x) => x.year).sort((p, q) => p.year.localeCompare(q.year)).slice(0, 14);
  const related = Object.entries(g.related ?? {}).map(([k, v]) => [k, arr(v).map((x) => ({ slug: (x.slug ?? null) as string | null, name: clean(x.name), cover: (x.cover_url ?? undefined) as string | undefined, year: x.released ? String(x.released).slice(0, 4) : "" }))] as const).filter(([, v]) => v.length > 0);
  const seen = new Set([g.slug]);
  const fresh = <T extends { slug: string }>(l: T[]) => l.filter((x) => x.slug && !seen.has(x.slug) && !!seen.add(x.slug));
  const like = await sized(fresh(arr(g.similar_games)).slice(0, 7).map((x) => ({ ...card(x), year: "", date: "" })));
  const also = await sized(fresh(arr(b.suggested)).slice(0, 6).map(card));
  /* As production: no ratings means no request. The words are the scale's own. */
  const rated = Number(g.reader_ratings_count ?? 0), rd = rated > 0 ? await api(`/games/${encodeURIComponent(g.slug)}/ratings`, 600) : null, say = ["", "Terrible", "Bad", "OK", "Good", "Excellent"];
  const avg = Number(rd?.aggregate?.average ?? 0);
  const readers = { count: Number(rd?.aggregate?.count ?? rated), avg: avg ? avg.toFixed(1) : "", word: say[Math.round(avg)] ?? "", total: Number(rd?.reviews?.total ?? 0), reviews: arr(rd?.reviews?.data).filter((r) => r.review).slice(0, 3).map((r) => ({ id: r.id as number, name: clean(r.user?.name ?? ""), username: (r.user?.username ?? "") as string, avatar: (r.user?.avatar_url ?? null) as string | null, rating: Number(r.rating ?? 0), word: say[r.rating] ?? "", when: r.created_at ? shortDate(dayKey(new Date(r.created_at))) : "", text: clean(r.review ?? "") })) };
  const tagOf = Object.fromEntries(Object.entries(TAG).map(([k, v]) => [v, k]));
  return {
    slug: g.slug as string, name: c.name, cover: c.cover, hero, amb, soon, days: soon ? Math.ceil((new Date(day).getTime() - Date.now()) / 864e5) : 0,
    when: g.release_precision === "day" || !g.release_precision ? c.date : c.year, year: c.year, plats: c.plats, genres: arr(g.genres).slice(0, 3).map((x) => String(x).replace(/\s*\(RPG\)|\/.*/, "")),
    devs, pubs, paras, adWorthy: paras.join(" ").length >= 200,
    rating: c.rating, house: g.techplay_score ? Number(g.techplay_score).toFixed(1) : undefined, meta: cs.metacritic?.score ? { score: cs.metacritic.score as number, url: cs.metacritic.url as string } : null, open: cs.opencritic?.score ? { score: cs.opencritic.score as number, url: cs.opencritic.url as string } : null,
    beat, thin: !!t && t.count > 0 && t.count < 5, readers,
    modes: arr(g.game_modes).map(String), together, views: arr(g.player_perspectives).map(String), engine: arr(g.engines).map(String)[0] ?? "", age: (g.esrb_rating?.name ?? "") as string,
    series: series.length > 1 ? series : [], seriesName: (g.series_name ?? "") as string, seriesSlug: (g.series_slug ?? "") as string,
    media, related, like, also,
    stores: arr(g.links?.store) as { service: string; url: string }[], social: arr(g.links?.social) as { service: string; url: string }[], reference: arr(g.links?.reference) as { service: string; url: string }[], website: (g.website ?? "") as string,
    articles: arr(b.articles).slice(0, 6).map((a) => ({ title: clean(a.title), href: `${SITE}/${a.path}/${a.slug}`, img: (a.image ?? undefined) as string | undefined, kind: (a.category ?? "") as string, when: a.published_at ? shortDate(dayKey(new Date(a.published_at))) : "", score: a.review_score as number | null })),
    tags: arr(g.tags).slice(0, 12).map((x) => ({ name: String(x), href: tagOf[x] ? `${SITE}/games/tag/${tagOf[x]}` : undefined })),
    alt: arr(g.alt_titles).map((a) => clean(a.title)).filter((x) => x !== c.name).slice(0, 6), langs: arr(g.languages) as { name: string; audio: boolean; interface: boolean; subtitles: boolean }[],
    groups: Object.entries(groups), needs: Object.entries(needs), box: arr(g.box_art).slice(0, 6).map((x) => (typeof x === "string" ? x : x?.image)).filter(Boolean) as string[], platforms: arr(g.platforms).map(String).filter((x) => !/^(PC|PlayStation|Xbox|Nintendo)$/.test(x) || arr(g.platforms).length === 1).slice(0, 10).join(", "),
  };
}
export type Game = NonNullable<Awaited<ReturnType<typeof getGame>>>;
