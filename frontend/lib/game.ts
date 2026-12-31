import { cache } from "react";
import { need } from "./api";
import { look, tint, vivid } from "./colour";
import { clean, dayKey, daysBetween, shortDate } from "./format";
import { card, plain, story, TAG } from "./games";
import { picture } from "./picture";
import { cards, ratings, SAY } from "./readers";
import v5 from "./v5-seed.json";

export { look, tint, vivid };
const V = v5 as any;
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : v ? [v] : []);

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

/* The game's whole record in one answer, asked for once a render: the page and its metadata share it. Never kept on disk: the
   catalogue has some 330,000 games and a crawler walks them all, a file each. null only when there is no such game. */
/* A route hands the slug over the way the address spells it, so a letter outside ASCII is already escaped: escaped a second time it
   named no game, and 225 pages ("metal-gear-solid-δ-snake-eater") answered 404 until 31 Dec 2026. */
const raw = (t: string) => { try { return decodeURIComponent(t); } catch { return t; } };
export const record = cache(async (slug: string) => { const b = await need(`/games/${encodeURIComponent(raw(slug))}/bundle`, 0); return b?.game?.slug ? b : null; });

/* The day, or only what is really known of it: the catalogue files "2027" and "Q1 2027" on the last day of their time */
export function known(day: string, precision: unknown) {
  const y = day.slice(0, 4);
  if (!day || precision === "year") return y;
  if (precision === "quarter") return `Q${Math.ceil(Number(day.slice(5, 7)) / 3)} ${y}`;
  if (precision === "month") return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
  return `${shortDate(day)} ${y}`;
}
const youtube = (u: unknown) => String(u).match(/(?:v=|embed\/|shorts\/|youtu\.be\/)([\w-]{11})/)?.[1];

export async function getGame(slug: string) {
  const b = await record(slug), g = b?.game;
  if (!g) return null;
  const c = card(g), today = dayKey(new Date()), day = c.day, soon = !!day && day > today, exact = !g.release_precision || g.release_precision === "day";
  const shots = arr(b.screenshots).map((s) => (typeof s === "string" ? { image: s, width: 1280, height: 720 } : s)).filter((s) => s.image);
  const art = arr(g.artworks);
  const hero = backdrop(g.slug, art, shots);
  const paras = story(g.description);
  const studios = arr(g.studios);
  const firm = (name: string, role: string) => { const low = name.toLowerCase(), s = studios.find((x) => x.role === role && (String(x.name).toLowerCase() === low || low.startsWith(String(x.name).toLowerCase()))); return { name: clean(name), href: s ? `/studios/${s.slug}` : undefined, logo: (s?.logo_url ?? undefined) as string | undefined }; };
  const devs = arr(g.developers).map((n) => firm(n, "developer")), pubs = arr(g.publishers).map((n) => firm(n, "publisher"));
  const t = g.time_to_beat;
  /* A pace above a thousand hours is one player's idle timer, not a length */
  const beat = t ? ([["Rushed", "main story only", t.hastily], ["Normally", "story and some extras", t.normally], ["Completionist", "everything in it", t.completely]] as [string, string, number][]).filter((x) => x[2] > 0 && x[2] < 1000) : [];
  const mp = g.multiplayer ?? {};
  const together = [mp.onlinemax > 1 ? `Online, up to ${mp.onlinemax}` : "", mp.onlinecoop ? "Online co-op" : "", mp.offlinecoop ? "Couch co-op" : "", mp.lancoop ? "LAN co-op" : "", mp.splitscreen ? "Split screen" : "", mp.campaigncoop ? "Campaign co-op" : "", mp.dropin ? "Drop-in" : ""].filter(Boolean);
  const needs: Record<string, string[]> = {};
  for (const a of arr(g.attributes)) if (/minimum|required|driver|video|sound|recommended/i.test(a.attribute_category_name)) (needs[a.attribute_category_name] ??= []).push(a.attribute_name);
  const media = [
    ...arr(g.videos).slice(0, 3).flatMap((u) => { const id = youtube(u); return id ? [{ video: id, src: `https://i.ytimg.com/vi/${id}/sddefault.jpg`, thumb: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, r: 1.78 }] : []; }),
    ...shots.slice(0, 12).map((s) => ({ video: "", src: s.image as string, thumb: (s.thumbnail_image ?? s.image) as string, r: s.width && s.height ? Math.min(2.4, Math.max(.62, s.width / s.height)) : 1.78 })),
    /* Artworks are often logo cards, so they only fill a gallery that is short of screenshots */
    ...art.filter((a) => a.width / a.height >= 1.2 && a.width / a.height <= 2.4).slice(0, shots.length < 4 ? 4 - shots.length : 0).map((a) => ({ video: "", src: a.image as string, thumb: (a.thumbnail_image ?? a.image) as string, r: Math.max(.62, a.width / a.height) })),
  ];
  const cs = g.critic_scores ?? {};
  /* As production: no ratings means no request. The words are the scale's own. */
  const rated = Number(g.reader_ratings_count ?? 0), rd = rated > 0 ? await ratings(g.slug) : null, avg = Number(rd?.aggregate?.average ?? 0);
  const readers = { count: Number(rd?.aggregate?.count ?? rated), avg: avg ? avg.toFixed(1) : "", word: SAY[Math.round(avg)] ?? "", total: Number(rd?.reviews?.total ?? 0), reviews: cards(rd, g.slug).slice(0, 3) };
  const tagOf = Object.fromEntries(Object.entries(TAG).map(([k, v]) => [v, k]));
  return {
    slug: g.slug as string, name: c.name, cover: c.cover, hero, soon, days: soon && exact ? daysBetween(today, day) : 0,
    when: known(day, g.release_precision), day, exact, year: c.year, plats: c.plats, genres: arr(g.genres).slice(0, 3).map((x) => String(x).replace(/\s*\(RPG\)|\/.*/, "")),
    devs: devs.slice(0, 2), pubs: pubs.slice(0, 2), paras, adWorthy: paras.join(" ").length >= 200,
    rating: c.rating, house: g.techplay_score ? Number(g.techplay_score).toFixed(1) : undefined, meta: cs.metacritic?.score ? { score: cs.metacritic.score as number, url: cs.metacritic.url as string } : null, open: cs.opencritic?.score ? { score: cs.opencritic.score as number, url: cs.opencritic.url as string } : null,
    beat, thin: !!t && t.count > 0 && t.count < 5, readers,
    modes: arr(g.game_modes).map(String), together, views: arr(g.player_perspectives).map(String), engine: arr(g.engines).map(String)[0] ?? "", age: (g.esrb_rating?.name ?? "") as string,
    seriesName: clean(g.series_name), seriesSlug: (g.series_slug ?? "") as string, media,
    stores: arr(g.links?.store) as { service: string; url: string }[], social: arr(g.links?.social) as { service: string; url: string }[], reference: arr(g.links?.reference) as { service: string; url: string }[], website: (g.website ?? "") as string,
    articles: arr(b.articles).slice(0, 6).map((a) => ({ title: clean(a.title), href: `/${a.path}/${a.slug}`, img: picture(a.image) ?? undefined, kind: (a.category ?? "") as string, when: a.published_at ? shortDate(dayKey(new Date(a.published_at))) : "", score: a.review_score as number | null })),
    tags: arr(g.tags).slice(0, 12).map((x) => ({ name: String(x), href: tagOf[x] ? `/games/tag/${tagOf[x]}` : undefined })),
    langs: arr(g.languages) as { name: string; audio: boolean; interface: boolean; subtitles: boolean }[],
    needs: Object.entries(needs), platforms: arr(g.platforms).map(String).filter((x) => !/^(PC|PlayStation|Xbox|Nintendo)$/.test(x) || arr(g.platforms).length === 1).slice(0, 10).join(", "),
    /* what a search engine is told besides: the whole lists, not the ones the page has room for */
    facts: { plain: plain(g.description), votes: Number(g.ratings_count ?? 0), alt: arr(g.alt_titles).map((a) => clean(a.title)).filter((x) => x && x !== c.name), genres: arr(g.genres).map(String), platforms: arr(g.platforms).map(String), tags: arr(g.tags).map(String), devs, pubs, shots: shots.slice(0, 5).map((s) => s.image as string), trailer: media.find((m) => m.video)?.video },
  };
}
export type Game = NonNullable<Awaited<ReturnType<typeof getGame>>>;
