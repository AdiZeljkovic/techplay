import { cache } from "react";
import { api, need } from "./api";
import { clean, dayKey, shortDate } from "./format";
import { backdrop, tint } from "./game";
import { card, type GameCard } from "./games";
import { picture } from "./picture";
import { ratio } from "./shape";
import v5 from "./v5-seed.json";

const V = v5 as any;
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : v ? [v] : []);
const year = (v: unknown) => (v ? String(v).slice(0, 4) : "");
const pool = async <T,>(l: T[], n: number, f: (x: T) => Promise<void>) => { const q = [...l]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()!); })); };

export type StudioQ = { sort?: string; page?: string; search?: string; country?: string };
export type Crest = { slug: string; name: string; logo?: string; country: string; iso: string; founded: string; kind: string; status: string; games: number; dev: number; pub: number };
export const crest = (x: any): Crest => ({ slug: x.slug, name: clean(x.name), logo: x.logo_url ?? undefined, country: x.country?.name ?? "", iso: x.country?.alpha2 ?? "", founded: year(x.founded), kind: x.kind ?? "", status: x.status ?? "", games: Number(x.games_count ?? 0), dev: Number(x.developed_count ?? 0), pub: Number(x.published_count ?? 0) });

export async function getStudios(q: StudioQ) {
  const p = new URLSearchParams({ sort: q.sort || "games", page: q.page || "1" });
  if (q.search) p.set("search", q.search);
  if (q.country) p.set("country", q.country.toUpperCase());
  /* what a reader types is asked for and not kept */
  const d = await api(`/studios?${p}`, q.search ? 0 : 3600);
  return d ? { items: arr(d.data).map(crest), total: Number(d.pagination?.total ?? 0), last: Number(d.pagination?.last_page ?? 1), ok: true } : { items: [] as Crest[], total: 0, last: 1, ok: false };
}

/* Same projection as public/art/world-dots.svg */
const TOP = 78, BOT = -56;
const LANDS: [string, string, number, number][] = [["US", "United States", 39, -98], ["CA", "Canada", 56, -106], ["BR", "Brazil", -12, -52], ["GB", "United Kingdom", 54, -2], ["FR", "France", 46.5, 2.5], ["ES", "Spain", 40, -3.7], ["DE", "Germany", 51, 10], ["NL", "Netherlands", 52.6, 5.3], ["IT", "Italy", 43, 12.5], ["SE", "Sweden", 62, 15], ["FI", "Finland", 64, 26], ["PL", "Poland", 52, 19.5], ["CZ", "Czechia", 49.8, 15.5], ["HR", "Croatia", 45.5, 16], ["BA", "Bosnia and Herzegovina", 44, 18], ["RS", "Serbia", 44, 21], ["UA", "Ukraine", 49, 32], ["RU", "Russia", 60, 90], ["CN", "China", 35, 104], ["KR", "South Korea", 36.5, 128], ["JP", "Japan", 37, 138], ["AU", "Australia", -25, 134]];
export const landName = (iso: string) => LANDS.find((l) => l[0] === iso.toUpperCase())?.[1];
export async function getWorld() {
  const out = await Promise.all(LANDS.map(async ([iso, name, lat, lon]) => { const r = await getStudios({ country: iso }); return { iso, name, x: ((lon + 180) / 360) * 100, y: ((TOP - lat) / (TOP - BOT)) * 100, total: r.total, top: r.items.slice(0, 5) }; }));
  return out.filter((c) => c.total > 0);
}

/* The houses the page opens on. Chosen for what players know them by, each with the game they are known for. */
const HOUSES: [string, string][] = [["rockstar-games", "red-dead-redemption-2"], ["fromsoftware", "elden-ring"], ["cd-projekt-red", "cyberpunk-2077"], ["nintendo", "the-legend-of-zelda-tears-of-the-kingdom"], ["larian-studios", "baldurs-gate-3-digital-deluxe-edition"], ["naughty-dog", "the-last-of-us-part-ii"], ["sie-santa-monica-studio", "god-of-war-ragnarok"], ["valve", "half-life-alyx"], ["capcom", "monster-hunter-wilds"], ["kojima-productions", "death-stranding-2-on-the-beach"], ["team-cherry", "hollow-knight"], ["arrowhead-game-studios", "helldivers-2"], ["supergiant-games", "hades-ii"], ["bioware", "mass-effect-legendary-edition"]];
const EXTRA: [string, string][] = [["sega", "sonic-frontiers"], ["konami", "metal-gear-solid-v-the-phantom-pain"], ["ubisoft-entertainment", "assassins-creed-shadows"], ["electronic-arts", "ea-sports-fc-25"], ["activision", "call-of-duty-black-ops-6"], ["blizzard-entertainment", "diablo-iv"], ["square-enix", "final-fantasy-vii-rebirth"]];
export const flagship = (slug: string) => [...HOUSES, ...EXTRA].find((h) => h[0] === slug)?.[1];

async function look(game?: string, cover?: string) {
  const own = game ? V.stage.find((s: any) => s.slug === game) : null;
  if (own) return { art: own.src as string, pos: own.pos as string, amb: own.tint as string, name: own.name as string, slug: game!, text: "" };
  const b = game ? await api(`/games/${encodeURIComponent(game)}/bundle`, 3600) : null;
  const g = b?.game, shots = arr(b?.screenshots).filter((x) => typeof x !== "string");
  const pic = g ? backdrop(g.slug, arr(g.artworks), shots) : null;
  return { art: pic?.src ?? null, pos: pic?.pos ?? "50% 30%", amb: pic?.tint || await tint(pic?.src ?? g?.cover_url ?? cover ?? ""), name: clean(g?.name ?? ""), slug: (g?.slug ?? game ?? "") as string, text: "" };
}

export async function getHouses() {
  const out: (Crest & { art: string | null; pos: string; amb: string; star: { slug: string; name: string }; line: string; best: { slug: string; name: string; cover?: string; r: number }[] })[] = [];
  await pool(HOUSES.map((h, i) => [h, i] as const), 5, async ([[slug, game], i]) => {
    const raw = (await api(`/studios/${slug}`, 3600))?.data;
    if (!raw) return;
    const best = arr(raw.developed).filter((g) => g.cover_url && g.rating).sort((a, b) => Number(b.rating) - Number(a.rating)).slice(0, 3);
    const l = await look(game, best[0]?.cover_url);
    const row = { ...crest(raw), art: l.art, pos: l.pos, amb: l.amb, star: { slug: l.slug, name: l.name }, line: clean(raw.description ?? "").split(/(?<=[.!?])\s/)[0].slice(0, 180), best: best.map((g) => ({ slug: g.slug as string, name: clean(g.name), cover: g.cover_url as string, r: .75 })) };
    out[i] = row;
  });
  return out.filter(Boolean);
}

/* One studio of a family as the record has it: where, since when, how many games, and whether it still stands */
export type Member = { slug: string; name: string; logo?: string; games: number; country: string; founded: string; status: string; kind: string; changed: string; became: { slug: string; name: string } | null };
const member = (x: any): Member => ({ slug: x.slug as string, name: clean(x.name), logo: x.logo_url ?? undefined, games: Number(x.games_count ?? 0), country: x.country?.name ?? "", founded: year(x.founded), status: x.status ?? "", kind: x.kind ?? "", changed: year(x.changed_at), became: x.became ? { slug: x.became.slug as string, name: clean(x.became.name) } : null });

const sized = async (l: GameCard[]) => { await Promise.all(l.map(async (g) => { g.r = await ratio(g.cover); })); return l; };
const once = (l: any[]) => { const s = new Set<string>(); return l.filter((g) => g.slug && !s.has(g.slug) && !!s.add(g.slug)); };

/* The studio's own record, asked for once a render: the page and its metadata share it. null only when there is no such studio. */
export const studioRecord = cache(async (slug: string) => (await need(`/studios/${encodeURIComponent(slug)}`, 3600))?.data ?? null);

export async function getStudio(slug: string, full = true) {
  const d = await studioRecord(slug);
  if (!d?.slug) return null;
  const today = dayKey(new Date());
  const dev = once(arr(d.developed)), pub = once(arr(d.published)).filter((g) => !dev.some((x) => x.slug === g.slug));
  const years = Object.entries((d.years ?? {}) as Record<string, number>).map(([y, n]) => [Number(y), Number(n)] as const).sort((a, b) => a[0] - b[0]);
  const rated = dev.filter((g) => Number(g.rating) > 0 && g.cover_url).sort((a, b) => Number(b.rating) - Number(a.rating));
  const star = flagship(d.slug) ?? rated[0]?.slug;
  let l = await look(star, rated[0]?.cover_url);
  if (!l.art && rated[0] && rated[0].slug !== star) { const alt = await look(rated[0].slug, rated[0].cover_url); if (alt.art) l = alt; }
  const soon = dev.filter((g) => String(g.released ?? "") > today);
  const avg = rated.length ? rated.reduce((n, g) => n + Number(g.rating), 0) / rated.length : 0;
  const peak = years.reduce((b, y) => (y[1] > b[1] ? y : b), [0, 0] as readonly [number, number]);
  const story = clean(d.description ?? "");
  const now = new Date().getFullYear(), since = Number(year(d.founded)) || years[0]?.[0] || now, recent = years.filter((y) => y[0] > now - 5).reduce((n, y) => n + y[1], 0);
  const scale = (v: number, top: number) => Math.min(1, Math.log(v + 1) / Math.log(top + 1));
  const stats = [
    { k: "Legacy", v: `${now - since} ${now - since === 1 ? "year" : "years"}`, p: Math.min(1, (now - since) / 45) },
    { k: "Output", v: `${Number(d.developed_count ?? 0).toLocaleString("en-GB")} developed`, p: scale(Number(d.developed_count ?? 0), 500) },
    { k: "Reach", v: `${Number(d.published_count ?? 0).toLocaleString("en-GB")} published`, p: scale(Number(d.published_count ?? 0), 1800) },
    { k: "Quality", v: avg ? `${avg.toFixed(1)} average` : "Not rated yet", p: avg ? Math.max(.05, (avg - 5) / 4.5) : 0 },
    { k: "Momentum", v: `${recent} in 5 years`, p: scale(recent, 60) },
  ];
  /* The games the track is built from: the best rated, without re-releases, and the flagship even when the list stops short of it */
  type Sig = GameCard & { art: string | null; pos: string; amb: string };
  const signature: Sig[] = [], news: { title: string; href: string; img?: string; when: string }[] = [];
  let sisters: Member[] = [], parent: Member | null = d.parent ? member(d.parent) : null, subs: Member[] = arr(d.subsidiaries).map(member);
  if (full) {
    const plain = rated.filter((g) => !/edition|bundle|collection|archives|soundtrack|\bpack\b|remaster/i.test(g.name)).slice(0, 10);
    const base = (await Promise.all([star && !plain.some((g) => g.slug === star) ? api(`/games/${encodeURIComponent(star)}/bundle`, 3600) : null, d.parent ? api(`/studios/${encodeURIComponent(d.parent.slug)}`, 3600) : null]));
    const head = base[0]?.game ? [base[0].game] : [], up = base[1]?.data;
    if (up) { parent = member(up); sisters = arr(up.subsidiaries).filter((x) => x.slug !== d.slug).map(member); }
    /* The family lists carry only name, logo and count; country, founding and status come from each studio's own record */
    const got = new Map<string, Member>();
    await pool([...subs, ...sisters].slice(0, 60).map((x) => x.slug), 6, async (k) => { const r = (await api(`/studios/${encodeURIComponent(k)}`, 3600))?.data; if (r?.slug) got.set(k, member(r)); });
    subs = subs.map((x) => got.get(x.slug) ?? x); sisters = sisters.map((x) => got.get(x.slug) ?? x);
    const all = [...head, ...plain].sort((a, b) => String(a.released).localeCompare(String(b.released)));
    await pool(all.map((g, i) => [g, i] as const), 5, async ([g, i]) => {
      const pic = await look(g.slug, g.cover_url), b = await api(`/games/${encodeURIComponent(g.slug)}/bundle`, 3600);
      signature[i] = { ...card(g), rating: g.rating ? Number(g.rating).toFixed(1) : undefined, art: pic.art, pos: pic.pos, amb: pic.amb };
      for (const a of arr(b?.articles).slice(0, 2)) if (!news.some((x) => x.href.endsWith(`/${a.slug}`))) news.push({ title: clean(a.title), href: `/${a.path}/${a.slug}`, img: picture(a.image) ?? undefined, when: a.published_at ? shortDate(dayKey(new Date(a.published_at))) : "" });
    });
  }
  return {
    ...crest(d), id: d.id as number, text: story, website: (d.website ?? "") as string, changed: year(d.changed_at), became: d.became ? { slug: d.became.slug as string, name: clean(d.became.name) } : null,
    parent, subs,
    ported: Number(d.ported_count ?? 0), art: l.art, pos: l.pos, amb: l.amb, star: l.slug ? { slug: l.slug, name: l.name } : null,
    career: dev.filter((g) => g.released && g.cover_url && String(g.released) <= today && !/edition|bundle|collection|archives|soundtrack|\bpack\b/i.test(g.name)).sort((a, b) => String(a.released).localeCompare(String(b.released))).slice(-32).map((g) => ({ ...card(g), rating: g.rating ? Number(g.rating).toFixed(1) : undefined })),
    best: full ? await sized(rated.slice(0, 12).map(card)) : [], soon: full ? await sized(soon.slice(0, 12).map(card)) : [], published: full ? await sized(pub.filter((g) => g.cover_url).slice(0, 12).map(card)) : [],
    stats, signature: signature.filter(Boolean), news: news.slice(0, 4), sisters, legacy: now - since, recent, family: arr(d.subsidiaries).length, next: soon.find((g) => g.cover_url) ? { slug: soon.find((g) => g.cover_url).slug as string, name: clean(soon.find((g) => g.cover_url).name), cover: soon.find((g) => g.cover_url).cover_url as string } : null,
    first: years[0]?.[0] ?? 0, last: years[years.length - 1]?.[0] ?? 0, peak: peak[0] ? { year: peak[0], games: peak[1] } : null, avg: avg ? Number(avg.toFixed(1)) : 0, top: rated[0] ? { slug: rated[0].slug as string, name: clean(rated[0].name), cover: rated[0].cover_url as string, rating: Number(rated[0].rating) } : null, soonCount: soon.length,
  };
}
