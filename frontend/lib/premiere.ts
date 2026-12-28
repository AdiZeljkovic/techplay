import { trophyArt } from "./trophies";
import { api, SITE, STORAGE } from "./api";
import { clean, dayKey, daysBetween, families, shortDate } from "./format";
import { S } from "./v5";
import legacy from "./seed.json";
import { rankTitle } from "./ranks";
import { backdrop, look, tint, vivid } from "./game";
import { getCast, getPlaces, getThings } from "./gta6";
import { asset, xpForLevel } from "./profile";

export type PSlide = { id: string; type: string; when?: string; by?: string; avatar?: string; read?: string; title: string; lines?: string; short: string; dek: string; art: string; pos: string; tall?: string; color: string; field?: string; href: string; cta: string; logo?: string; slug?: string; game?: string; score?: number; word?: string; tone?: string };

const plat = (p: string[] = []) => {
  const s = p.join(" ");
  const out = families(p).map((f) => ({ pc: "PC", playstation: "PS", xbox: "Xbox", nintendo: /Switch 2/.test(s) ? "Switch 2" : "Switch" }[f]));
  return out.join(" · ") || "TBC";
};
const rel = (day: string, today: string) => { const n = daysBetween(day, today); return n === 0 ? "Today" : n === 1 ? "Yesterday" : shortDate(day); };


/* Editorial choices. In production an editor makes these, and the game link is Article.game_id. */
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const img = (s?: string | null) => (!s ? "" : /^https?:|^\//.test(s) ? s : STORAGE + s);
const word = (v: number) => (v >= 9 ? "Masterpiece" : v >= 8 ? "Great" : v >= 7 ? "Good" : v >= 6 ? "Fair" : "Poor");
const tone = (v: number) => (v >= 8 ? "hi" : v >= 6 ? "mid" : "lo");
const gameOf = (t: string) => clean(t).replace(/\s*[-–:]\s*(early access )?review.*$/i, "").replace(/\s+early access$/i, "").replace(/, a relaxing.*$/i, "");
const GTA = "grand-theft-auto-vi";
export async function discord() {
  try {
    const r = await fetch("https://discord.com/api/v10/invites/wPQG9gUMXH?with_counts=true", { next: { revalidate: 600 }, signal: AbortSignal.timeout(6000) });
    const j = r.ok ? await r.json() : null;
    return j ? { members: j.approximate_member_count, online: j.approximate_presence_count } : null;
  } catch { return null; }
}

/* Owner's rule: hours appear only for public profiles. A profile that goes private leaves the wall.
   No answer counts as private: the wall would rather be one short. */
export function showable(players: any[], profiles: any[]) {
  return players.flatMap((p, i) => {
    const u = profiles[i];
    if (!u || u.is_private === true || u.can_view === false) return [];
    const deep = u?.player_card?.deepest;
    return [deep?.slug === p.slug ? { ...p, hours: deep.hours } : p];
  });
}

/* A card's ground: the hue of its picture, with the strength chosen per hue, so warm tones come out copper and not mud */
export const ground = (c: string) => { const h = Number(/hsl\((\d+)/.exec(c)?.[1] ?? 262); const [sat, lum] = h < 42 || h >= 340 ? [62, 29] : h < 100 ? [38, 21] : h < 170 ? [44, 23] : h < 262 ? [50, 30] : [42, 30]; return `hsl(${h} ${sat}% ${lum}%)`; };

/* Coming up: the calendar's own "most anticipated" for this month and the next two, the games still ahead, in date order.
   The picture is the game's own wide art when it has one, as on the calendar. */
async function comingUp(today: string) {
  const t = new Date(`${today}T12:00:00Z`), months = [0, 1, 2].map((i) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + i, 1)).toISOString().slice(0, 7));
  const cals = await Promise.all(months.map((m) => api(`/calendar?month=${m}`, 900)));
  const seen = new Set<string>();
  const list = cals.flatMap((c: any) => arr(c?.data?.most_anticipated)).filter((g) => String(g.released) >= today && g.cover_url && !/(?<!standard )edition|bundle|upgrade|soundtrack|\bdlc\b|demo/i.test(g.name) && !seen.has(g.slug) && !!seen.add(g.slug))
    .sort((a, b) => String(a.released).localeCompare(String(b.released))).slice(0, 10);
  return Promise.all(list.map(async (g) => {
    const b = await api(`/games/${encodeURIComponent(g.slug)}/bundle`, 3600), shots = arr(b?.screenshots).map((x) => (typeof x === "string" ? x : x?.image)).filter(Boolean) as string[], own = backdrop(g.slug, arr(b?.game?.artworks), arr(b?.screenshots).filter((s) => typeof s !== "string"));
    const on = String(g.released).slice(0, 10), days = daysBetween(today, on), d = new Date(`${on}T12:00:00Z`);
    const platforms = arr(g.platforms).map(String);
    /* A store banner (460 by 215) falls apart when it fills a card: the game's own full-size screenshot does that, and the banner stays whole beside the title */
    const banner = /\/header[^/]*\.jpg/.test(String(g.cover_url)), wide = (own?.src ?? (banner ? shots[0] : null) ?? g.cover_url) as string, slice = shots[0] ?? wide;
    return {
      slice: { src: slice, pos: await look(slice) }, banner: banner && wide !== g.cover_url ? (g.cover_url as string) : null, full: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d),
      slug: g.slug as string, name: clean(g.name).replace(/\s+standard edition$/i, ""), url: `${SITE}/games/${g.slug}`, cover: { src: g.cover_url }, art: { src: wide }, pos: own?.pos ?? "50% 30%",
      day: on.slice(8), mon: new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(d), yr: on.slice(0, 4), precise: true, when: shortDate(on),
      fam: families(platforms), platforms: plat(platforms), big: false, days, field: ground(await vivid(wide)),
    };
  }));
}

/* The hub and the tools the front page points at. field: a deep tone taken from the entry's own picture (sampled 2026-12-22) */
const TOOLS = [
  { key: "gta", href: "/gta6", name: "GTA 6 Hub", line: "Map, characters, vehicles, weapons", field: "hsl(282 36% 27%)" },
  { key: "gw2", href: "/gw2", name: "GW2 Advisor", line: "What to do next in Guild Wars 2", field: "hsl(14 55% 25%)" },
  { key: "backlog", href: "/backlog-advisor", name: "What to play next", line: "Scored from the games you own", field: "hsl(212 50% 27%)" },
  { key: "lists", href: "/lists", name: "Game Lists", line: "Rankings and tier lists", field: "hsl(196 30% 25%)" },
];

/* The GTA 6 Hub's own data: the game's date, and the first of each list with its real count */
async function gtaHub(today: string) {
  const [g, cast, vehicles, weapons, places] = await Promise.all([api(`/games/${GTA}`, 3600), getCast(), getThings("vehicles"), getThings("weapons"), getPlaces()]);
  const on = String((g?.data ?? g)?.released ?? "").slice(0, 10);
  return {
    on, days: on ? daysBetween(today, on) : null, when: on ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${on}T12:00:00Z`)) : "",
    counts: { cast: cast.length, vehicles: vehicles.length, weapons: weapons.length, places: places.length, maybe: places.filter((p) => p.maybe).length },
    cast: [...cast].sort((a, b) => Number(b.role === "protagonist") - Number(a.role === "protagonist")).slice(0, 6).map((c) => ({ name: c.name, slug: c.slug, src: c.image, role: c.role })),
    vehicles: vehicles.slice(0, 6).map((v) => ({ name: v.name, slug: v.slug, src: v.image })),
    weapons: weapons.slice(0, 6).map((v) => ({ name: v.name, slug: v.slug, src: v.image })),
  };
}

/* The guides, each with the game it belongs to (the guide's own page names it) */
async function guideList() {
  const r = await api("/guides?per_page=12", 300), items = arr(r?.data);
  return Promise.all(items.map(async (x) => {
    const s = await api(`/guides/${encodeURIComponent(x.slug)}`, 3600);
    return { title: clean(x.title), url: `${SITE}/guides/${x.slug}`, difficulty: x.difficulty as string | undefined, game: clean(s?.game?.name ?? ""), art: img(x.featured_image_url) };
  }));
}

export async function getPremiere() {
  const today = dayKey(new Date());
  const av = (n?: string) => (n ? S.authors?.[n] : undefined);

  const [feed, home, releases, hub, guides] = await Promise.all([api("/feed/latest?limit=12", 120), api("/home", 120), comingUp(today), gtaHub(today), guideList()]);
  const items: any[] = (feed?.data?.items ?? []).filter((a: any) => a.kind === "article");
  const wire = items.map((a: any) => ({ title: clean(a.title), url: SITE + a.url, img: a.featured_image_url, label: a.category?.name ?? a.section, dek: clean(a.excerpt ?? ""), author: a.author?.name, avatar: a.author?.avatar, score: a.review_score ? Number(a.review_score) : undefined, day: String(a.published_at).slice(0, 10), time: String(a.published_at).slice(11, 16) }))
    .slice(0, 7).map((a: any) => ({ ...a, stamp: `${rel(a.day, today)}, ${a.time}`, tone: a.score == null ? undefined : tone(a.score) }));
/* the colour of each story's own picture, as the hero has it */
const wireFields = await Promise.all(wire.map((a: any) => vivid(a.img ?? "")));
wire.forEach((a: any, k: number) => { a.field = ground(wireFields[k]); });

  /* The hero is the portal's own: the stories editors flag is_featured_in_hero, in their order */
  const H = home?.data ?? null;
  const flagged: any[] = (H?.hero ?? []).slice(0, 5);
  const link = (a: any) => { const score = a.review_score ? Number(a.review_score) : undefined; return `${SITE}/${score != null ? "reviews" : a.category?.type === "tech" ? "hardware" : "news"}/${a.slug}`; };
  const slides: PSlide[] = flagged.map((a: any): PSlide => {
    const art = S.heroArt?.[a.featured_image_url], score = a.review_score ? Number(a.review_score) : undefined;
    const name = gameOf(a.title), first = clean(a.excerpt).split(/(?<=[.!?])\s/)[0];
    return { id: `a${a.id}`, type: score != null ? "Review" : a.category?.name ?? "Story", when: a.published_at_human, by: a.author?.display_name, avatar: a.author?.avatar_url ?? av(a.author?.display_name), read: a.reading_time, title: score != null ? name : clean(a.title), short: score != null ? name : clean(a.title), dek: first.length > 150 ? first.slice(0, 147).replace(/\s\S*$/, "") + "…" : first, art: art?.src ?? a.featured_image_url, pos: "50% 30%", color: art?.color ?? "#1A1420", href: link(a), cta: score != null ? "Read the review" : "Read the story", ...(score != null ? { score, word: word(score), tone: tone(score) } : {}) };
  });

  /* Each story's own colour, for the hero designs that stand type on a flat field */
  const fields = await Promise.all(slides.map((x) => vivid(x.art)));
  slides.forEach((x, k) => { x.field = fields[k]; });
  /* and where to look when a phone cuts the wide picture to a tall poster (HeroPhone, candidate a) */
  const talls = await Promise.all(slides.map((x) => look(x.art, 180, 220)));
  slides.forEach((x, k) => { x.tall = talls[k]; });

  /* Reviews: the portal's own latest reviews, the best of them first */
  const reviews = arr(H?.reviews).filter((a) => a.review_score).map((a) => {
    const score = Number(a.review_score);
    return { title: clean(a.title), game: gameOf(a.title), url: link(a), art: { src: a.featured_image_url }, score, word: word(score), tone: tone(score), excerpt: clean(a.excerpt ?? ""), author: a.author?.display_name ?? "", avatar: a.author?.avatar_url ?? av(a.author?.display_name), label: a.published_at_human ?? "", ratings: [] as [string, number][], field: "" };
  }).sort((a, b) => b.score - a.score);
  /* The five part scores only come with the full review, so the lead asks for its own */
  const top5 = reviews.slice(0, 5), fulls = await Promise.all(top5.map((r) => api(`/reviews/${encodeURIComponent(r.url.split("/").pop() ?? "")}`, 3600))), reviewTint = reviews[0] ? await tint(reviews[0].art.src, 0.3) : null;
  const rvFields = await Promise.all(top5.map((r) => vivid(r.art.src)));
  top5.forEach((r, i) => { r.field = ground(rvFields[i]); r.ratings = Object.entries(((fulls[i] as any)?.data ?? fulls[i])?.review_data?.ratings ?? {}).map(([k, v]) => [k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, " "), Number(v)] as [string, number]).filter(([, v]) => v > 0).slice(0, 5); });

  /* Hardware: the portal's own hardware block on /home, drawn like Latest (a lead and two pairs) */
  const hardware = arr(H?.tech).filter((a) => a.featured_image_url).slice(0, 6).map((a: any) => {
    const score = a.review_score ? Number(a.review_score) : undefined, iso = String(a.published_at ?? "");
    return { title: clean(a.title), url: link(a), img: a.featured_image_url, label: a.category?.name ?? "", dek: clean(a.excerpt ?? ""), author: a.author?.display_name ?? "", avatar: a.author?.avatar_url ?? av(a.author?.display_name), score, tone: score == null ? undefined : tone(score), stamp: `${rel(iso.slice(0, 10), today)}, ${iso.slice(11, 16)}` };
  });

  /* Browse and Community read live, and fall back to the last good snapshot. */
  const C = S.community;
  const SECS = ["news", "reviews", "tech", "guides"];
  const [hubApi, lb, stats, seasonApi, invite, tree, studioApi, ...secs] = await Promise.all([api("/games/hub", 3600), api("/leaderboard", 300), api("/forum/stats", 300), api("/seasons/active", 3600), discord(), api("/navigation/tree", 3600), api("/studios?per_page=8", 86400), ...SECS.map((k) => api(`/feed/latest?type=${k}&limit=4`, 300))]);
  /* The newest stories of each section, for the Discover menu */
  const latest: Record<string, any[]> = Object.fromEntries(SECS.map((k, i) => [k, (((secs[i] as any)?.data?.items ?? []) as any[]).filter((a) => a.featured_image_url).slice(0, 3).map((a) => ({ title: clean(a.title), url: SITE + a.url, img: a.featured_image_url, label: a.category?.name ?? (k === "guides" ? "Guide" : ""), score: a.review_score ? Number(a.review_score) : undefined, stamp: a.published_at ? rel(String(a.published_at).slice(0, 10), today) : "" }))]));
  const profiles = await Promise.all(C.players.map((p: any) => api(`/users/${p.username}`, 3600)));
  const fac = hubApi?.data?.facets;
  const count = Number(hubApi?.data?.stats?.games ?? S.count);
  const facet = (name: string) => fac?.genres?.find((f: any) => f.name === name)?.count as number | undefined;
  /* The stage shows the pictured game's own full-size art from its page; the small local picture stays as the fallback and the phone tile */
  const GART: Record<string, string> = { "Hollow Knight": "hollow-knight", Firewatch: "firewatch", "Devil May Cry 5": "devil-may-cry-5", "Portal 2": "portal-2", "Elden Ring": "elden-ring", "Civilization VI": "sid-meiers-civilization-vi", "Cities: Skylines": "cities-skylines", "Halo Infinite": "halo-infinite" };
  const tiles = await Promise.all(S.browse.genres.map(async (x: any) => { const slug = GART[x.game], b = slug ? await api(`/games/${slug}/bundle`, 86400) : null, own = b ? backdrop(slug, arr(b?.game?.artworks), arr(b?.screenshots).filter((q) => typeof q !== "string")) : null; return { ...x, count: facet(x.facet) ?? x.count, big: (own?.src ?? x.src) as string, bigPos: (own ? own.pos : x.pos) as string, field: ground(await vivid(x.src)) }; }));
  /* The menu's genres, with the catalogue's own counts (the facet is named in full where the menu shortens it) */
  const FACET: Record<string, string> = { RPG: "Role-playing (RPG)" };
  const menuGenres = (legacy.genres as any[]).map((x) => ({ ...x, img: x.art.replace("t_1080p", "t_720p"), url: `${SITE}/games/genre/${x.slug}`, count: facet(FACET[x.name] ?? x.name) ?? null }));
  /* The menus draw every picture on a colour of its own: the newest stories of each section and the six genres */
  await Promise.all([...Object.values(latest).flat(), ...menuGenres].map(async (x: any) => { x.field = ground(await vivid(x.img)); }));
  const eras = await Promise.all([...(fac?.eras ?? S.browse.eras)].reverse().map(async (e: any) => { const m = { ...e, ...S.browse.eraArt[e.key], label: e.key === "earlier" ? "Pre-1980" : e.label }; return { ...m, field: ground(await vivid(m.src)) }; }));
  const real = (e: any) => !String(e.username).startsWith("deleted_user_");
  const entries: any[] = (lb?.data?.entries ?? C.entries).filter(real);
  const sn = seasonApi?.data ?? { name: C.season.name, description: C.season.description, start_date: C.season.start, end_date: C.season.end };
  const [label, title] = String(sn.name).split(/:\s*/);
  const seasonDays = sn.end_date ? Math.max(0, daysBetween(today, String(sn.end_date).slice(0, 10))) : null;
  const guideGames = [...new Set(guides.map((g) => g.game).filter(Boolean))];
  return {
    nav: tree?.news ? tree : S.navTree, studios: studioApi?.data?.length ? { total: studioApi.pagination.total, top: studioApi.data } : S.studios,
    today, wire, seasonFrom: sn.start_date ? shortDate(String(sn.start_date).slice(0, 10)) : null, seasonTo: sn.end_date ? shortDate(String(sn.end_date).slice(0, 10)) : null, slides, releases, gta: hub, tools: TOOLS, gtaDays: hub.days, seasonDays, genres: tiles, menuGenres, eras, count, reviews, reviewTint, wireTint: wire[0]?.img ? await tint(wire[0].img) : null, hardwareTint: hardware[0]?.img ? await tint(hardware[0].img) : null, seasonPct: sn.start_date && sn.end_date ? Math.min(100, Math.max(0, Math.round((100 * daysBetween(String(sn.start_date).slice(0, 10), today)) / Math.max(1, daysBetween(String(sn.start_date).slice(0, 10), String(sn.end_date).slice(0, 10)))))) : null, hardware: await Promise.all(hardware.map(async (a) => ({ ...a, field: ground(await vivid(a.img)) }))), guides, guideGames, guideSets: await Promise.all(guideGames.map(async (game) => { const mine = guides.filter((g) => g.game === game), p = Object.entries((S as any).guidePanels ?? {}).find(([k]) => { const a = game.toLowerCase(), b = k.toLowerCase(); return a === b || a.startsWith(`${b}:`); })?.[1] as any, art = (p?.art ?? mine[0]?.art ?? "") as string; return { game, art, field: ground(await vivid(art)), guides: mine }; })),
    players: await Promise.all(showable(C.players, profiles).map(async (p: any) => { const e = entries.find((x) => x.username === p.username), m = { ...p, ...(e ? { pos: e.position, rank: e.rank_title, level: e.level, xp: e.value } : {}) }; return { ...m, rank: rankTitle(m.rank ?? "Newcomer"), field: ground(await vivid(m.src)) }; })),
    members: (stats?.members ?? C.members).toLocaleString("en-GB"), discord: invite ?? C.discord,
    season: { label, title }, latest,
    board: entries.slice(0, 8).map((e: any, i: number) => ({ pos: i + 1, username: e.username as string, name: clean(e.name || e.username), avatar: (e.avatar_url || undefined) as string | undefined, rank: rankTitle(e.rank_title ?? "Newcomer"), level: Number(e.level ?? 1), xp: Number(e.value ?? 0) })),
  };
}

export { S, SITE };
/* The same bar as the live portal */
export const PNAV = [["p-disc", "Discover", "/news"], ["", "Feed", "/latest"], ["p-games", "Games", "/games"], ["p-studios", "Studios", "/studios"], ["p-tools", "Tools", ""], ["", "Shop", "/shop"]].map(([id, label, h]) => ({ id: id || undefined, label, href: h ? SITE + h : undefined }));
export const FOOT = [
  ["Games", [["Game Database", "/games"], ["Release Calendar", "/calendar"], ["Studios", "/studios"], ["Game Lists", "/lists"]]],
  ["Read", [["News", "/news"], ["The Feed", "/latest"], ["Reviews", "/reviews"], ["Guides", "/guides"], ["Hardware", "/hardware"]]],
  ["Hubs & Tools", [["GTA 6 Hub", "/gta6"], ["GW2 Advisor", "/gw2"], ["What to play next", "/backlog-advisor"]]],
  ["TechPlay", [["About Us", "/about"], ["Contact", "/contact"], ["Advertise", "/marketing"], ["Rating System", "/rating-system"], ["Shop", "/shop"], ["Support Us", "/support"]]],
] as const;
