import { api, need, ORIGIN, STORAGE } from "./api";
import { clean } from "./format";
import v5 from "./v5-seed.json";
import { rankTitle } from "./ranks";

export const pretty = (d?: string | null) => (d ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Sarajevo" }).format(new Date(d)) : "");
export const word = (s: number) => (s >= 9 ? "Masterpiece" : s >= 8 ? "Great" : s >= 7 ? "Good" : s >= 6 ? "Fair" : "Poor");
export const tone = (s: number) => (s >= 8 ? "hi" : s >= 6 ? "mid" : "lo");
const TOOLS: Record<string, { name: string; sub: string; href: string; art: string }> = {
  "guild-wars-2": { name: "GW2 Advisor", sub: "What to do next in Guild Wars 2", href: "/gw2", art: "/art/article/guild-wars-2-taught-me-t.webp" },
  "grand-theft-auto-vi": { name: "GTA 6 Hub", sub: "Map, characters, vehicles, weapons", href: "/gta6", art: "/brand/gta6-hub.webp" },
};
const PATH: Record<string, string> = { news: "news", reviews: "reviews", tech: "hardware", guides: "guides" };
const SECTION: Record<string, string> = { news: "News", reviews: "Reviews", tech: "Hardware", guides: "Guides" };
const LEVEL: Record<string, number> = { beginner: 1, intermediate: 2, advanced: 3 };
export const href = (slug: string, kind = "news") => `/${PATH[kind] ?? "news"}/${slug}`;
const TINT: Record<string, string> = { news: "#2A1430", reviews: "#0F2130", tech: "#2A1518", guides: "#1C152E" };
const abs = (u?: string | null) => (!u || /^https?:/.test(u) ? u : `${STORAGE}${u.replace(/^\//, "")}`);
/* Excerpts are stored cut at a fixed length, often mid-word */
const tidy = (t: string) => (!t || /[.!?\u2026"\u201d]$/.test(t.trim()) ? t.trim() : `${t.trim().replace(/\s+\S*$/, "").replace(/[\s,;:\u2013\u2014-]+$/, "")}\u2026`);
const rows = (d: any): any[] => (Array.isArray(d) ? d : d?.data ?? d?.results ?? []);

/* The same picture of a game the seed scripts take, read live for any article */
async function worldOf(slug: string) {
  const [raw, sh, vi, se, ra] = await Promise.all([api(`/games/${slug}`, 3600), api(`/games/${slug}/screenshots`, 3600), api(`/games/${slug}/videos`, 3600), api(`/games/${slug}/series`, 3600), api(`/games/${slug}/ratings`, 3600)]);
  const g = raw?.data ?? raw;
  if (!g?.slug) return undefined;
  const yt = (u: string) => /(?:v=|youtu\.be\/)([\w-]{6,})/.exec(u)?.[1];
  const list = rows(se).filter((x) => x.cover_url && x.released);
  list.push({ slug, name: g.name, released: g.released, cover_url: g.cover_url });
  const series = list.sort((a, b) => String(a.released).localeCompare(String(b.released))).slice(-8).map((x) => ({ slug: x.slug, name: clean(x.name), year: String(x.released).slice(0, 4), cover: x.cover_url }));
  const links = Object.fromEntries((g.links?.reference ?? []).map((x: any) => [x.service, x.url]));
  const about = String(g.description ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).slice(0, 2).join(" ").slice(0, 320);
  return {
    screens: rows(sh).slice(0, 6).map((x) => ({ src: x.image, thumb: x.thumbnail_image ?? x.image })), videos: [...new Set(rows(vi).map(yt).filter(Boolean))].slice(0, 2),
    series: series.length > 1 ? series : [], seriesName: g.series_name, seriesSlug: g.series_slug, about: clean(about), website: g.website, wiki: links["Community Wiki"], wikipedia: links.Wikipedia,
    studios: (g.studios ?? []).slice(0, 2).map((x: any) => ({ name: x.name, slug: x.slug, role: x.role })), modes: (g.game_modes ?? []).slice(0, 2), hours: g.time_to_beat?.normally,
    readers: { count: ra?.aggregate?.count ?? 0, avg: ra?.aggregate?.average },
  };
}

/* An article, asked of its own section first and then of the others: links to the wrong section are out in the world, and the page
   answers those with a redirect. Only a real "not there" moves on; an API that is down throws. */
async function remote(slug: string, k?: string) {
  for (const kind of [...new Set([k, "news", "reviews", "tech", "guides"])]) {
    if (!kind || !PATH[kind]) continue;
    const live = await need(`/${kind}/${encodeURIComponent(slug)}`, 900);
    const doc = kind === "guides" ? live?.guide && { ...live.guide, game: live.game } : live?.data;
    if (!doc?.title) continue;
    const g = doc.game?.slug;
    const [world, more, cm] = await Promise.all([g ? worldOf(g) : undefined, g ? api(`/games/${g}/articles`, 3600) : null, doc.comments ? null : api(`/comments/${kind === "guides" ? "guide" : "article"}/${doc.id}`, 300)]);
    const pics = [...String(doc.content).matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => [m[1], null]);
    return { ...doc, kind, art: abs(doc.featured_image_url), art_w: doc.featured_image_width ?? 1400, art_h: doc.featured_image_height ?? 788, tint: TINT[kind], imgs: Object.fromEntries(pics), more: rows(more), world, comments: doc.comments ?? rows(cm) };
  }
  return null;
}

/* The stored HTML, tidied for reading: anchors for the contents list, real alt text, video links as players. */
function prepare(html: string, ad: boolean, dims: Record<string, number[] | null> = {}) {
  const toc: { id: string; text: string; lvl: number }[] = [];
  let k = 0;
  let out = html.replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<h([23])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, l, t) => { const text = clean(t.replace(/<[^>]+>/g, "")); const id = `s${++k}`; toc.push({ id, text, lvl: +l }); return `<h${l} id="${id}">${text}</h${l}>`; })
    .replace(/<img\b([^>]*)>/gi, (_, r) => { const d = dims[/src="([^"]+)"/.exec(r)?.[1] ?? ""]; return `<button type="button" class="zm" aria-label="Enlarge image"><img${r.replace(/alt="[^"]*\.(webp|jpe?g|png)"/i, 'alt=""')}${d ? ` width="${d[0]}" height="${d[1]}" loading="lazy"` : ""}></button>`; })
    .replace(/<table\b/gi, '<table tabindex="0"')
    .replace(/<p>\s*<a href="https?:\/\/(?:youtu\.be\/|www\.youtube\.com\/watch\?v=)([\w-]{6,})[^"]*"[^>]*>[^<]*<\/a>\s*<\/p>/gi, (_, id) => `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Video" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div>`);
  if (ad) { let n = 0; out = out.replace(/<\/p>/g, (m) => (++n === 3 ? `${m}<aside class="ad" aria-label="Advertisement"><div>Advertisement</div></aside>` : m)); }
  return { html: out, toc };
}

export async function getArticle(slug: string, k?: string) {
  const s = await remote(slug, k);
  if (!s) return null;

  const a = s;
  const words = String(a.content).replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  const score = a.review_score ? Number(a.review_score) : undefined;
  const form: "review" | "long" | "news" | "guide" = s.kind === "guides" ? "guide" : score != null ? "review" : words > 800 ? "long" : "news";
  const { html, toc: heads } = prepare(String(a.content), words > 400, s.imgs);
  const tops = heads.filter((h) => h.lvl === 2);
  const toc = form === "guide" && tops.length > 2 ? tops : heads;
  const others = (Array.isArray(a.more) ? a.more : []).filter((x: any) => x.slug !== slug);
  const tech = s.kind === "tech" ? await api("/tech?page=1", 300) : null;
  const picks = (a.related_articles ?? []).slice(0, 4).map((x: any) => x.slug);
  const hw = s.kind === "tech" ? { line: (v5 as any).tech.line, category: clean(a.category?.name ?? ""), items: (tech?.data?.length ? tech.data : (v5 as any).tech.featured).filter((x: any) => x.slug !== slug && !picks.includes(x.slug) && x.featured_image_url).slice(0, 5).map((x: any) => ({ title: clean(x.title), img: x.featured_image_url, href: href(x.slug, "tech") })) } : null;
  const r = a.review_data ?? {}, g = a.game ?? {};
  const released = g.released ? String(g.released).slice(0, 10) : null;
  const left = released ? Math.ceil((new Date(released).getTime() - Date.now()) / 864e5) : null;
  const seen = new Set<string>();
  const w = { screens: [], videos: [], series: [], studios: [], modes: [], readers: { count: 0 }, ...(s.world ?? {}) } as any;
  const pics = w.screens.length ? w.screens : Object.keys(s.imgs ?? {}).map((src) => ({ src, thumb: src }));
  const media = [...w.videos.map((id: string) => ({ video: id, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, full: w.poster?.[id] })), ...pics].slice(0, 8);
  const plats = [...(g.platforms?.length ? g.platforms : r.platforms ?? [])].filter((p: string) => !["Windows", "Mac", "Linux"].includes(p) || !(g.platforms ?? []).includes("PC")).map((p: string) => p.replace(/\s*\(.*\)$/, "")).filter((p: string) => !seen.has(p) && seen.add(p)).slice(0, 4);
  const genres = (g.genres?.length ? g.genres : r.genres ?? []).slice(0, 2).map((x: string) => x.replace(/\s*\(RPG\)/, "").replace(/\/.*/, ""));
  const name = clean(a.author?.display_name ?? a.author?.name ?? "TechPlay");
  return {
    slug, form, html, toc, score, word: score != null ? word(score) : undefined, tone: score != null ? tone(score) : undefined,
    title: clean(a.title).replace(/\s*[-–]\s*review$/i, "").replace(/\s*\(FULL GUIDE\)/i, ""), dek: tidy(clean(a.excerpt ?? "")), art: a.art, artAlt: clean(a.featured_image_alt ?? ""), artW: a.art_w, artH: a.art_h, tint: a.tint,
    date: pretty(a.published_at), iso: a.published_at, read: a.reading_time ?? `${Math.ceil(words / 200)} min read`, words,
    section: SECTION[s.kind], sectionHref: `/${PATH[s.kind]}`, category: s.kind === "guides" ? clean(g.name ?? "") : clean(a.category?.name ?? ""), url: `${ORIGIN}/${PATH[s.kind]}/${slug}`, kind: s.kind, hw, difficulty: a.difficulty as string | undefined, level: LEVEL[a.difficulty] ?? 0, steps: (a.steps ?? []).filter((x: any) => x?.title || x?.description) as any[],
    author: { name, avatar: a.author?.avatar_url, bio: clean(a.author?.bio ?? ""), href: `/author/${a.author?.author_slug || a.author?.username}`, initials: name.split(" ").map((w: string) => w[0]).join("").slice(0, 2) },
    game: g.slug ? { slug: g.slug, name: clean(g.name), cover: g.cover_url, released: pretty(released), upcoming: left != null && left > 0, plats, genres, world: w, media, still: w.screens[0]?.thumb, studios: w.studios, hours: w.hours, tool: TOOLS[g.slug], oc: g.critic_scores?.opencritic?.score ? { score: g.critic_scores.opencritic.score, tier: g.critic_scores.opencritic.tier } : null } : null,
    minutes: Math.max(1, parseInt(a.reading_time ?? "") || Math.ceil(words / 200)), video: a.featured_video_url ?? null,
    verdict: score != null ? { conclusion: clean(r.conclusion ?? ""), cta: r.cta ? String(r.cta).replace(/_/g, " ") : null, ratings: Object.entries(r.ratings ?? {}) as [string, number][], pros: (r.pros ?? []).filter(Boolean), cons: (r.cons ?? []).filter(Boolean) } : null,
    comments: (a.comments ?? []).map((c: any) => ({ id: c.id, text: clean(c.content), who: c.user?.name ?? c.user?.username, avatar: c.user?.avatar_url, rank: rankTitle(c.user?.rank?.name), when: pretty(c.created_at), score: Number(c.score ?? 0), replies: (c.replies ?? []).map((x: any) => ({ id: x.id, text: clean(x.content), who: x.user?.name ?? x.user?.username, avatar: x.user?.avatar_url, rank: rankTitle(x.user?.rank?.name), when: pretty(x.created_at), score: Number(x.score ?? 0) })) })),
    related: form === "guide" ? others.slice(0, 4).map((x: any) => ({ title: clean(x.title).replace(/\s*\(FULL GUIDE\)/i, ""), img: abs(x.featured_image_url ?? x.image) ?? "", href: href(x.slug, "guides") }))
      : (a.related_articles ?? []).slice(0, 4).map((x: any) => ({ title: clean(x.title), img: x.featured_image_url, href: href(x.slug, s.kind === "tech" ? "tech" : /\/reviews\//.test(x.featured_image_url ?? "") ? "reviews" : "news") })),
    more: others.slice(form === "guide" ? 4 : 0, form === "guide" ? 8 : 4).map((x: any) => ({ title: clean(x.title), href: href(x.slug) })),
  };
}
