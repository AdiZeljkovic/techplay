import { cache } from "react";
import { api, need, SITE, STORAGE } from "./api";
import { ground, look, tint, vivid } from "./colour";
import { clean, dayKey, daysBetween, families, shortDate, word } from "./format";
import { backdrop } from "./game";
import { rankTitle } from "./ranks";
import { shot } from "./shot";
import { S } from "./v5";

/* What the front page draws, and the smaller part every other page needs: the menus under the header.
   Nothing here is typed in. The one hand-made part is which picture stands for a genre and for a game's guides (v5-seed.json). */
export type PSlide = { id: string; type: string; title: string; short: string; art: string; thumb: string; pos: string; tall?: string; color: string; field?: string; href: string; cta: string; score?: number; word?: string; tone?: string };

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const img = (s?: string | null) => (!s ? "" : /^https?:|^\//.test(s) ? s : STORAGE + s);
const tone = (v: number) => (v >= 8 ? "hi" : v >= 6 ? "mid" : "lo");
const plat = (p: string[] = []) => {
  const s = p.join(" ");
  return families(p).map((f) => ({ pc: "PC", playstation: "PS", xbox: "Xbox", nintendo: /Switch 2/.test(s) ? "Switch 2" : "Switch" }[f])).join(" · ") || "TBC";
};
const gameOf = (t: string) => clean(t).replace(/\s*[-–:]\s*(early access )?review.*$/i, "").replace(/\s+early access$/i, "").replace(/, a relaxing.*$/i, "");
const link = (a: any) => `${SITE}/${a.category?.type === "tech" ? "hardware" : a.review_score || a.category?.type === "reviews" ? "reviews" : "news"}/${a.slug}`;
/* A time without a zone is Sarajevo's already, /home writes UTC. Both are said in Sarajevo time. */
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Sarajevo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const at = (s?: string | null): [string, string] => { const v = String(s ?? ""); if (!v) return ["", ""]; if (!/T.*(Z|[+-]\d\d:?\d\d)$/.test(v)) return [v.slice(0, 10), v.slice(11, 16)]; const d = new Date(v); return [dayKey(d), clock.format(d)]; };
const day = (d: string, today: string) => { if (!d) return ""; const n = daysBetween(d, today); return n === 0 ? "Today" : n === 1 ? "Yesterday" : n > 300 ? `${shortDate(d)} ${d.slice(0, 4)}` : shortDate(d); };

export async function discord() {
  try {
    const r = await fetch("https://discord.com/api/v10/invites/wPQG9gUMXH?with_counts=true", { next: { revalidate: 600 }, signal: AbortSignal.timeout(6000) });
    const j = r.ok ? await r.json() : null;
    return j ? { members: j.approximate_member_count as number, online: j.approximate_presence_count as number } : null;
  } catch { return null; }
}

/* Coming up: the calendar's own "most anticipated" for this month and the next two, the games still ahead, in date order.
   The months are asked one after the other and only as far as needed: the menus want three games, the front page ten.
   The picture is the game's own wide art when it has one, as on the calendar. */
async function coming(want: number) {
  const today = dayKey(new Date()), t = new Date(`${today}T12:00:00Z`), seen = new Set<string>(), ahead: any[] = [];
  for (let i = 0; i < 3 && ahead.length < want; i++) {
    const month = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + i, 1)).toISOString().slice(0, 7);
    const got = arr((await api(`/calendar?month=${month}`, 900))?.data?.most_anticipated).filter((g) => String(g.released) >= today && g.cover_url && !/(?<!standard )edition|bundle|upgrade|soundtrack|\bdlc\b|demo/i.test(g.name) && !seen.has(g.slug) && !!seen.add(g.slug));
    ahead.push(...got.sort((a, b) => String(a.released).localeCompare(String(b.released))));
  }
  return Promise.all(ahead.slice(0, want).map(async (g) => {
    const b = await api(`/games/${encodeURIComponent(g.slug)}/bundle`, 3600), shots = arr(b?.screenshots).map((x) => (typeof x === "string" ? x : x?.image)).filter(Boolean) as string[], own = backdrop(g.slug, arr(b?.game?.artworks), arr(b?.screenshots).filter((s) => typeof s !== "string"));
    const on = String(g.released).slice(0, 10), platforms = arr(g.platforms).map(String);
    /* A store banner (460 by 215) falls apart when it fills a card: the game's own full-size screenshot does that */
    const banner = /\/header[^/]*\.jpg/.test(String(g.cover_url)), wide = (own?.src ?? (banner ? shots[0] : null) ?? g.cover_url) as string;
    return {
      slug: g.slug as string, name: clean(g.name).replace(/\s+standard edition$/i, ""), url: `${SITE}/games/${g.slug}`, art: { src: wide }, pos: own?.pos ?? "50% 30%", slice: shots[0] ?? wide,
      on, day: on.slice(8), mon: new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${on}T12:00:00Z`)), when: shortDate(on), days: daysBetween(today, on), fam: families(platforms), platforms: plat(platforms),
    };
  }));
}
/* The front page's list, also what leads the days of the calendar */
export const getReleases = cache(() => coming(10));

/* The portal's latest reviews, the best of them first */
export const getReviews = cache(async () => arr((await api("/home", 600))?.data?.reviews).filter((a) => a.review_score && a.featured_image_url).map((a) => {
  const score = Number(a.review_score);
  return { title: clean(a.title), game: gameOf(a.title), url: link(a), art: { src: a.featured_image_url as string }, score, word: word(score), tone: tone(score), excerpt: clean(a.excerpt ?? ""), author: clean(a.author?.display_name ?? ""), avatar: (a.author?.avatar_url ?? undefined) as string | undefined, label: (a.published_at_human ?? "") as string };
}).sort((a, b) => b.score - a.score));

/* The hub and the tools the front page points at. Each has the owner's drawing, /tools/<key>.svg,
   on the site's red */
const TOOLS = [
  { key: "gta", href: "/gta6", name: "GTA 6 Hub", line: "Map, characters, vehicles, weapons" },
  { key: "gw2", href: "/gw2", name: "GW2 Advisor", line: "What to do next in Guild Wars 2" },
  { key: "backlog", href: "/backlog-advisor", name: "What to play next", line: "Scored from the games you own" },
  { key: "lists", href: "/lists", name: "Game Lists", line: "Rankings and tier lists" },
];

/* The genres: a picture for each is ours, the number of games is the catalogue's own */
const genres = (hub: any) => Promise.all((S.browse.genres as { facet: string; name: string; url: string; src: string; pos: string }[]).map(async (g) => ({ ...g, count: (arr(hub?.data?.facets?.genres).find((f) => f.name === g.facet)?.count ?? null) as number | null, field: ground(await vivid(g.src)) })));

/* Guides have no categories, they have levels: the menu names the ones that hold a guide */
const LEVELS = ["beginner", "intermediate", "advanced"];

/* The menus under the header, on every page. Nine reads, all of them shared by the whole site and kept, so a page adds none of its
   own: the front page's /home (news, reviews, hardware), the guides, the categories, the catalogue's counts, the studios, and three
   releases with their pictures. menusX() draws them. */
export const getMenus = cache(async () => {
  const today = dayKey(new Date());
  const [home, guides, hub, tree, studios, next] = await Promise.all([api("/home", 600), api("/guides", 600), api("/games/hub", 3600), api("/navigation/tree", 3600), api("/studios?per_page=8", 86400), coming(3)]);
  const H = home?.data;
  const three = (l: unknown, kind: string) => arr(l).filter((a) => a.featured_image_url).slice(0, 3).map((a) => {
    const src = img(a.featured_image_url);
    return { title: clean(a.title), url: kind === "guides" ? `${SITE}/guides/${a.slug}` : link(a), img: shot(src, 640), label: clean(a.category?.name ?? (kind === "guides" ? a.game?.name ?? "Guide" : "")), score: a.review_score ? Number(a.review_score) : undefined, stamp: day(at(a.published_at)[0], today) };
  });
  const [news, reviews, tech, how] = [three(H?.news, "news"), three(H?.reviews, "reviews"), three(H?.tech, "tech"), three(guides?.data, "guides")];
  /* What stands in for a section with nothing to show: the newest story there is, and when not one came back, the way to all of them */
  const any = [news, reviews, tech, how].flat()[0];
  const slides = [any ? { type: any.label, short: any.title, href: any.url, art: any.img } : { type: "Stories", short: "Everything new, in News", href: `${SITE}/news`, art: "/tools/lists.svg" }] as (Pick<PSlide, "type" | "short" | "href" | "art"> & { score?: number })[];
  return {
    slides, latest: { news, reviews, tech, guides: how }, tools: TOOLS,
    nav: { news: arr(tree?.news), reviews: arr(tree?.reviews), tech: arr(tree?.tech), guides: LEVELS.filter((l) => arr(guides?.data).some((g) => g.difficulty === l)).map((l) => ({ name: l[0].toUpperCase() + l.slice(1), href: `/guides/${l}` })) } as Record<"news" | "reviews" | "tech" | "guides", { name: string; href: string }[]>,
    count: Number(hub?.data?.stats?.games ?? 0), genres: await genres(hub), studios: { total: Number(studios?.pagination?.total ?? 0), top: arr(studios?.data) },
    releases: next,
  };
});
export type Menus = Awaited<ReturnType<typeof getMenus>>;

/* Community: public members who have games, each with the one they have played the most. Owner's rule: hours appear
   only for a public profile, and a profile that goes private leaves the wall; no answer counts as private, so the wall would rather
   be short. The picture is the game's, never the player's. */
async function players() {
  const top = arr((await api("/community", 600))?.data?.players).slice(0, 10);
  const read = await Promise.all(top.map(async (e) => {
    const u = await api(`/users/${encodeURIComponent(e.username)}`, 600), deep = u?.player_card?.deepest;
    return !u || u.is_private === true || u.can_view === false || !deep?.slug || !(deep.hours > 0) ? null : { username: e.username as string, name: clean(e.name || e.username), avatar: (e.avatar_url || undefined) as string | undefined, rank: rankTitle(e.rank_title ?? "Newcomer"), level: Number(e.level ?? 1), slug: deep.slug as string, game: clean(deep.name), hours: Number(deep.hours), cover: deep.cover_url as string | null };
  }));
  const five = await Promise.all(read.filter((x) => x !== null).slice(0, 5).map(async (p) => {
    const b = await api(`/games/${encodeURIComponent(p.slug)}/bundle`, 3600), own = b ? backdrop(p.slug, arr(b.game?.artworks), arr(b.screenshots).filter((s) => typeof s !== "string")) : null, src = own?.src ?? p.cover;
    return src ? { ...p, src, pos: own?.pos ?? "50% 30%" } : null;
  }));
  return five.filter((x) => x !== null);
}

export async function getPremiere() {
  const today = dayKey(new Date());
  /* The feed is what this page is, so it is asked for with need(): when the API does not answer the page fails, and Next goes on
     serving the last good copy. Asked with api(), it drew a front page with no stories and kept that one instead. */
  const [menus, home, soon, guideApi, all, folk, invite] = await Promise.all([getMenus(), need("/home", 600), getReleases(), api("/guides", 600), getReviews(), players(), discord()]);

  const wire = arr(home?.data?.latest_global).slice(0, 7).map((a, k) => {
    const score = a.review_score ? Number(a.review_score) : undefined, src = img(a.featured_image_url), [d, time] = at(a.published_at);
    return { title: clean(a.title), url: link(a), img: shot(src, k < 3 ? 828 : 640), src, label: clean(a.category?.name ?? ""), author: clean(a.author?.display_name ?? ""), avatar: shot(a.author?.avatar_url, 64), score, tone: score == null ? undefined : tone(score), stamp: `${day(d, today)}, ${time}` };
  });

  /* The hero is the portal's own: the stories editors flag for it, in their order. field: the story's own colour, for type on a flat
     ground; tall: where to look when a phone cuts the wide picture to a poster (HeroPhone). */
  const slides = await Promise.all(arr(home?.data?.hero).filter((a) => a.featured_image_url).slice(0, 5).map(async (a, k): Promise<PSlide> => {
    const src = img(a.featured_image_url), score = a.review_score ? Number(a.review_score) : undefined, title = score != null ? gameOf(a.title) : clean(a.title), [field, tall] = await Promise.all([vivid(src), look(src, 180, 220)]);
    return { id: `a${a.id}`, type: score != null ? "Review" : clean(a.category?.name ?? "Story"), title, short: title, art: shot(src, k ? 1080 : 1200), thumb: shot(src, 384), pos: "50% 30%", tall, color: "#1A1420", field, href: link(a), cta: score != null ? "Read the review" : "Read the story", ...(score != null ? { score, word: word(score), tone: tone(score) } : {}) };
  }));

  const hardware = arr(home?.data?.tech).filter((a) => a.featured_image_url).slice(0, 4).map((a) => {
    const score = a.review_score ? Number(a.review_score) : undefined, src = img(a.featured_image_url), [d, time] = at(a.published_at);
    return { title: clean(a.title), url: link(a), img: shot(src, 640), label: clean(a.category?.name ?? ""), author: "", avatar: undefined, score, tone: score == null ? undefined : tone(score), stamp: `${day(d, today)}, ${time}` };
  });

  /* The guides, in a folder for each game they belong to */
  const sets = new Map<string, { title: string; url: string; difficulty?: string; art: string }[]>();
  for (const g of arr(guideApi?.data)) { const game = clean(g.game?.name ?? ""); if (game) sets.set(game, [...(sets.get(game) ?? []), { title: clean(g.title), url: `${SITE}/guides/${g.slug}`, difficulty: g.difficulty ?? undefined, art: img(g.featured_image_url) }]); }
  const guideSets = [...sets].map(([game, guides]) => {
    const low = game.toLowerCase(), own = Object.entries(S.guidePanels as Record<string, { art: string }>).find(([k]) => low === k.toLowerCase() || low.startsWith(`${k.toLowerCase()}:`))?.[1], art = own?.art ?? guides[0].art;
    return { game, art: shot(art, 640), guides };
  });

  const best = all.slice(0, 5);
  return {
    ...menus, slides, wire, hardware, guideSets, players: folk, discord: invite,
    releases: await Promise.all(soon.map(async (r) => ({ ...r, slicePos: await look(r.slice) }))),
    reviews: best.map((r) => ({ ...r, art: { src: shot(r.art.src, 1080) }, thumb: shot(r.art.src, 640), avatar: shot(r.avatar, 64) })),
    reviewTint: best[0] ? await tint(best[0].art.src, 0.3) : null,
    /* the menus keep their own three releases and their own stand-in story */
    menus,
  };
}

export { ground, S, SITE };
/* The bar: every section is an item of its own with its own menu (asked 2026-12-29; four of them shared one called Discover) */
export const PNAV = [["p-news", "News", "/news"], ["p-rev", "Reviews", "/reviews"], ["p-hard", "Hardware", "/hardware"], ["p-guides", "Guides", "/guides"], ["p-games", "Games", "/games"], ["p-studios", "Studios", "/studios"], ["p-tools", "Tools", ""], ["", "Shop", "/shop"]].map(([id, label, h]) => ({ id: id || undefined, label, href: h ? SITE + h : undefined }));
export const FOOT = [
  ["Games", [["Game Database", "/games"], ["Release Calendar", "/calendar"], ["Studios", "/studios"], ["Game Lists", "/lists"]]],
  ["Read", [["News", "/news"], ["Reviews", "/reviews"], ["Guides", "/guides"], ["Hardware", "/hardware"]]],
  ["Hubs & Tools", [["GTA 6 Hub", "/gta6"], ["GW2 Advisor", "/gw2"], ["What to play next", "/backlog-advisor"]]],
  ["TechPlay", [["About Us", "/about"], ["Contact", "/contact"], ["Advertise", "/marketing"], ["Rating System", "/rating-system"], ["Shop", "/shop"]]],
] as const;
