import { api, ApiDown, getServerApiUrl, need, ORIGIN, serverHeaders, STORAGE } from "./api";
import { clean, word } from "./format";
import { articleDates } from "./articleDates";
import { noteOf } from "./notes";
import { searchDescription } from "./searchCopy";
import { getSite, type Site } from "./site";

export const pretty = (d?: string | null) => (d ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Sarajevo" }).format(new Date(d)) : "");
export { word };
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
    return dress(doc, kind);
  }
  return null;
}

/* The same piece with what stands around it: the game's page, the other guides of that game, the conversation */
async function dress(doc: any, kind: string) {
  const g = doc.game?.slug;
  const [world, more, cm] = await Promise.all([g ? worldOf(g) : undefined, g && kind === "guides" ? api(`/games/${g}/articles`, 3600) : null, doc.comments ? null : api(`/comments/${kind === "guides" ? "guide" : "article"}/${doc.id}`, 300)]);
  const pics = [...String(doc.content).matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => [m[1], null]);
  return { ...doc, kind, art: abs(doc.featured_image_url), art_w: doc.featured_image_width ?? 1400, art_h: doc.featured_image_height ?? 788, tint: TINT[kind], imgs: Object.fromEntries(pics), more: rows(more), world, comments: doc.comments ?? rows(cm) };
}

const YT = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/;
/* The player address of a YouTube link, from the moment the link points at (t=548s, t=9m8s) */
export function player(url: string, play = false) {
  const id = YT.exec(url)?.[1];
  if (!id) return null;
  const t = /[?&](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?(?:&|$)/.exec(url), start = t ? Number(t[1] ?? 0) * 3600 + Number(t[2] ?? 0) * 60 + Number(t[3] ?? 0) : 0;
  const q = [play ? "autoplay=1" : "", start ? `start=${start}` : ""].filter(Boolean).join("&");
  return `https://www.youtube-nocookie.com/embed/${id}${q ? `?${q}` : ""}`;
}
const frame = (cls: string, src: string, title: string, more = "") => `<div class="${cls}"><iframe src="${src}" title="${title}" loading="lazy" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen${more}></iframe></div>`;
/* A YouTube video in the text is its picture and a play mark; the player, 850 KB of it, comes when a reader presses it (Bits.InText).
   It is a link to the video underneath, so it also works before the page wakes up, and a crawler can follow it. */
function film(url: string): string | null {
  const src = player(url, true), id = YT.exec(url)?.[1];
  if (!src || !id) return null;
  const from = /start=(\d+)/.exec(src)?.[1], pic = (size: string) => `https://i.ytimg.com/vi_webp/${id}/${size}.webp`;
  return `<a class="yt" href="https://www.youtube.com/watch?v=${id}${from ? `&amp;t=${from}s` : ""}" target="_blank" rel="noopener noreferrer" data-film="${src.replace(/&/g, "&amp;")}" aria-label="Play video"><picture><source media="(max-width: 700px)" srcset="${pic("sddefault")}"><img src="${pic("maxresdefault")}" alt="" width="1280" height="720" loading="lazy" referrerpolicy="no-referrer"></picture><i aria-hidden="true"></i></a>`;
}
const tweet = (id: string) => frame("em em--x", `https://platform.twitter.com/embed/Tweet.html?dnt=true&id=${id}&theme=dark`, "Post on X", ' scrolling="no"');
/* An address an editor pasted on a line of its own is meant to be the thing itself. The four hosts are the ones frame-src allows. */
function embed(url: string): string | null {
  const u = url.replace(/&amp;/g, "&"), yt = film(u);
  if (yt) return yt;
  const x = /^https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/\w+\/status\/(\d+)/.exec(u);
  if (x) return tweet(x[1]);
  const ig = /^https?:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel)\/([\w-]+)/.exec(u);
  if (ig) return frame("em em--ig", `https://www.instagram.com/${ig[1]}/${ig[2]}/embed/`, "Instagram post", ' scrolling="no"');
  if (/^https?:\/\/(?:www\.|web\.|m\.)?facebook\.com\/(?:[^/]+\/(?:posts|videos)\/|permalink\.php\?|watch\/\?v=\d)/.test(u)) return frame("em em--fb", `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(u)}&show_text=true&width=500`, "Facebook post", ' scrolling="no"');
  return null;
}

/* AdSense's in-article unit may only stand between two blocks of running text. A </p> inside a table, a list or a quote is not
   that, so only the top level counts: the end of a paragraph, and the end of a list, a table or a quote that stands on its own
   (a story that is mostly lists would otherwise have no place at all).
   The first stands after the opening, where most readers still are: the earliest place with two blocks and 400 characters above
   it. A story under 700 characters has none. After that there is one for every 2,000 characters to read, eight at the most,
   spread evenly over the rest of the text. A place is only a place with room around it: 1,800 characters from the unit before
   and 600 before the end (the unit after the article stands below the author's box, so the two are never neighbours). Never
   against a video or an embedded post, where a finger that misses the player lands on the ad; beside a picture only when nothing
   else is near, since an ad under a picture reads as its caption. Bits.InText fills the places. */
const EDGE = /<(\/?)(table|thead|tbody|tfoot|tr|td|th|ul|ol|li|dl|blockquote|figure|pre|aside|details)\b[^>]*>|<\/p\s*>/gi;
const WHOLE = /^(?:table|ul|ol|dl|blockquote|pre)$/i;
const PLAYER_NEXT = /^\s*(?:<p[^>]*>\s*)?(?:<(?:iframe|video)\b|<[a-z]+[^>]*class="[^"]*\b(?:yt|em)\b)/i;
const PLAYER_BEFORE = /(?:<\/(?:iframe|video)>|<i aria-hidden="true"><\/i><\/a>)\s*(?:<\/[a-z]+>\s*)*<\/p>\s*$/i;
const PICTURE_NEXT = /^\s*(?:<figure\b|(?:<[a-z]+[^>]*>\s*)*<img)/i, PICTURE_BEFORE = /(?:<img[^>]*>\s*(?:<\/[a-z]+>\s*)*<\/p>|<\/figure>)\s*$/i;
function slots(html: string) {
  const ends: number[] = [];
  let depth = 0;
  for (const m of html.matchAll(EDGE)) {
    const end = m.index + m[0].length;
    if (m[1] === undefined) { if (depth === 0) ends.push(end); }
    else if (!m[1]) depth++;
    else { depth = Math.max(0, depth - 1); if (depth === 0 && WHOLE.test(m[2])) ends.push(end); }
  }
  const n = ends.length, all = html.length, text = html.replace(/<[^>]+>/g, "").length;
  const c = text < 700 ? 0 : Math.min(8, Math.max(1, Math.floor(text / 2000)));
  const after = (e: number) => html.slice(e, e + 240), before = (e: number) => html.slice(Math.max(0, e - 600), e);
  const open = (i: number, last: number) => i >= 1 && ends[i] >= 400 && ends[i] - last >= 1800 && all - ends[i] >= 600 && !PLAYER_NEXT.test(after(ends[i])) && !PLAYER_BEFORE.test(before(ends[i]));
  const cost = (e: number, want: number) => Math.abs(e - want) + (PICTURE_NEXT.test(after(e)) || PICTURE_BEFORE.test(before(e)) ? 1500 : 0);
  const at: number[] = [];
  for (let k = 1, from = 1, last = -1800, first = 0; k <= c; k++) {
    const want = k === 1 ? 0 : first + ((all - first) * (k - 1)) / c;
    let best = -1;
    for (let i = from; i < n; i++) if (open(i, last) && (best < 0 || cost(ends[i], want) < cost(ends[best], want))) best = i;
    if (best < 0) break;
    at.push(ends[best]);
    if (k === 1) first = ends[best];
    last = ends[best];
    from = best + 1;
  }
  return at.reverse().reduce((h, i) => `${h.slice(0, i)}<aside class="ad" data-ad aria-label="Advertisement"></aside>${h.slice(i)}`, html);
}

/* The stored HTML, tidied for reading: anchors for the contents list, real alt text, pasted addresses as players and posts. */
function prepare(html: string, dims: Record<string, number[] | null> = {}, ads = true) {
  const toc: { id: string; text: string; lvl: number }[] = [];
  let k = 0;
  const out = html
    /* the embed code of a post, pasted as code and as text */
    .replace(/&lt;blockquote[^>]*?class=(?:&quot;|")twitter-tweet[\s\S]*?(?:twitter|x)\.com\/\w+\/status\/(\d+)[\s\S]*?&lt;\/blockquote&gt;(?:\s*&lt;script[\s\S]*?&lt;\/script&gt;)?/gi, (_, id) => tweet(id))
    .replace(/<blockquote[^>]*?class="twitter-tweet"[\s\S]*?(?:twitter|x)\.com\/\w+\/status\/(\d+)[\s\S]*?<\/blockquote>/gi, (_, id) => tweet(id))
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    /* the editor leaves empty paragraphs behind; one that holds a picture or a player is not empty */
    .replace(/<p[^>]*>((?:(?!<\/p>)[\s\S])*)<\/p>/gi, (m, t) => (/<(?:img|video|iframe|svg)\b/i.test(t) || t.replace(/<[^>]*>|&nbsp;|&#160;|[\s\u200B-\u200D\uFEFF]/gi, "") ? m : ""))
    .replace(/<h([23])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, l, t) => { const text = clean(t.replace(/<[^>]+>/g, "")); const id = `s${++k}`; toc.push({ id, text, lvl: +l }); return `<h${l} id="${id}">${text}</h${l}>`; })
    .replace(/<img\b([^>]*)>/gi, (_, r) => { const d = dims[/src="([^"]+)"/.exec(r)?.[1] ?? ""]; return `<button type="button" class="zm" aria-label="Enlarge image"><img${r.replace(/alt="[^"]*\.(webp|jpe?g|png)"/i, 'alt=""')}${d ? ` width="${d[0]}" height="${d[1]}" loading="lazy"` : ""}></button>`; })
    .replace(/<table\b/gi, '<table tabindex="0"')
    .replace(/<p\b[^>]*>(?:\s|&nbsp;)*(?:<a\b[^>]*?href="(https?:\/\/[^"]+)"[^>]*>\s*https?:\/\/[^<]*<\/a>|(https?:\/\/[^\s<]+))(?:\s|&nbsp;)*<\/p>/gi, (m, a, b) => embed(a ?? b) ?? m)
    .replace(/<iframe\b[^>]*?src="([^"]*youtube[^"]*\/embed\/[^"]*)"[^>]*>\s*<\/iframe>/gi, (m, u) => embed(u) ?? m)
    /* a link that leaves the site opens beside the article */
    .replace(/<a\b(?![^>]*\btarget=)([^>]*?href="(https?:\/\/[^"]+)"[^>]*)>/gi, (m, r, u) => (/^https?:\/\/(?:[\w-]+\.)?techplay\.gg\b/i.test(u) ? m : `<a${r.replace(/\srel="[^"]*"/i, "")} target="_blank" rel="noopener noreferrer">`));
  return { html: ads ? slots(out) : out, toc };
}

/* The first time a story names its game, the name leads to the game's page, unless the writer linked it already. "The Witcher" in
   "The Witcher 4" is another game, and a heading, a link or a picture's caption is no place for one. */
function gameLink(html: string, name: string, slug: string) {
  if (name.length < 4 || html.includes(`/games/${slug}"`)) return html;
  const word = new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/&/g, "&amp;").replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['\u2019]/g, "(?:['\u2019]|&#0?39;)")}(?![\\p{L}\\p{N}]|\\s\\d)`, "u");
  let shut = 0, done = false;
  return html.split(/(<[^>]+>)/).map((part) => {
    if (done) return part;
    const tag = /^<(\/?)(?:a|h[1-6]|pre|code|figcaption|button|aside)\b/i.exec(part);
    if (tag) shut += tag[1] ? -1 : 1;
    if (part.startsWith("<") || shut) return part;
    return part.replace(word, (m) => { done = true; return `<a href="/games/${slug}">${m}</a>`; });
  }).join("");
}

/* Said beside the date only when the text changed on a later day; a correction an hour after publishing is the same story. */
function revised(a: any) {
  const { published, modified } = articleDates(a);
  return modified && pretty(modified) !== pretty(published) ? { updated: pretty(modified), updatedIso: modified } : { updated: undefined, updatedIso: undefined };
}

/* A story about the Demon Slayer film carries the game of the same name, and the film is what its text means. */
const onScreen = (a: any) => /movies/i.test(a.category?.name ?? "");

/* What a search engine reads about the piece, in the shapes the site has always sent: a news story, a scored review, a guide. */
function facts(a: any, kind: string, slug: string, art: string | null | undefined, site: Site) {
  const url = `${ORIGIN}/${PATH[kind]}/${slug}`, { published, modified } = articleDates(a), name = a.author?.display_name || a.author?.name || a.author?.username || "TechPlay";
  const author = { "@type": "Person", name, ...(a.author?.username ? { url: `${ORIGIN}/author/${a.author.author_slug || a.author.username}` } : {}) };
  const publisher = { "@type": "Organization", "@id": `${ORIGIN}/#organization`, name: site.name, logo: { "@type": "ImageObject", url: site.logo } };
  const headline = clean(a.title), description = searchDescription(a) || undefined, image = art ? [art] : [];
  const trail = [["Home", ORIGIN], [SECTION[kind], `${ORIGIN}/${PATH[kind]}`], [clean(a.title), url]];
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: trail.map(([n, item], i) => ({ "@type": "ListItem", position: i + 1, name: n, item })) };
  if (kind === "reviews" && a.review_score) return [crumbs, {
    /* One critic's score, said as one: this used to go out as a shop product with an "average" of a single vote */
    "@context": "https://schema.org", "@type": "Review", name: headline, headline, url, mainEntityOfPage: { "@type": "WebPage", "@id": url }, description, image, datePublished: published, dateModified: modified, author, publisher,
    itemReviewed: { "@type": "VideoGame", name: clean(a.game?.name || a.review_data?.game_title || a.item_name || a.title), ...(a.game?.slug ? { url: `${ORIGIN}/games/${a.game.slug}` } : {}), ...(a.game?.cover_url || image.length ? { image: a.game?.cover_url || image[0] } : {}) },
    reviewRating: { "@type": "Rating", ratingValue: String(a.review_score), bestRating: "10", worstRating: "1" },
  }];
  const steps = ((a.steps ?? []) as any[]).filter((x) => x?.title || x?.description);
  return [crumbs, {
    "@context": "https://schema.org", "@type": kind === "guides" ? "Article" : "NewsArticle", mainEntityOfPage: { "@type": "WebPage", "@id": url }, headline, description, image, datePublished: published, dateModified: modified, author: [author], publisher, url, ...(a.category?.name ? { articleSection: clean(a.category.name) } : {}), ...(a.game?.slug && !onScreen(a) ? { about: { "@type": "VideoGame", name: clean(a.game.name), url: `${ORIGIN}/games/${a.game.slug}` } } : {}),
    speakable: { "@type": "SpeakableSpecification", cssSelector: ["h1", ".sypl__dek"] },
  }, ...(kind === "guides" && steps.length ? [{
    "@context": "https://schema.org", "@type": "HowTo", name: a.title, image, author,
    step: steps.map((x, i) => ({ "@type": "HowToStep", position: i + 1, name: x.title || `Step ${i + 1}`, text: String(x.description ?? "").replace(/<[^>]+>/g, "").trim() || x.title, ...(x.image ? { image: abs(x.image) } : {}) })),
  }] : [])];
}

export async function getArticle(slug: string, k?: string) {
  const s = await remote(slug, k);
  return s ? shape(s, slug) : null;
}

/* A piece that is not out yet, as the writing screen in the admin holds it (backend: PiecePreview). Asked anew every time, and
   without the places for ads: nobody is reading it. null when the key has run out. */
export async function getDraft(key: string) {
  const res = await fetch(`${getServerApiUrl()}/preview/${encodeURIComponent(key)}`, { cache: "no-store", signal: AbortSignal.timeout(12000), headers: serverHeaders() });
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiDown("/preview", res.status);
  const { kind, piece, game } = (await res.json()).data;
  return shape(await dress({ ...piece, ...(kind === "guides" ? { game } : {}), comments: [] }, kind), piece.slug, false);
}

/* What the page draws, out of what the API sent */
async function shape(s: any, slug: string, ads = true) {
  const a = s;
  const words = String(a.content).replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  const score = a.review_score ? Number(a.review_score) : undefined;
  const form: "review" | "long" | "news" | "guide" = s.kind === "guides" ? "guide" : score != null ? "review" : words > 800 ? "long" : "news";
  const { html, toc: heads } = prepare(String(a.content ?? ""), s.imgs, ads);
  const tops = heads.filter((h) => h.lvl === 2);
  const toc = form === "guide" && tops.length > 2 ? tops : heads;
  const others = (Array.isArray(a.more) ? a.more : []).filter((x: any) => x.slug !== slug);
  const hw = s.kind === "tech" ? { line: "Hardware, handhelds and the machines the games run on.", category: clean(a.category?.name ?? "") } : null;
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
    id: Number(a.id), ld: facts(a, s.kind, slug, a.art, await getSite()), slug, form, html: a.game?.slug && !onScreen(a) ? gameLink(html, clean(a.game.name), a.game.slug) : html, toc, score, word: score != null ? word(score) : undefined,
    title: clean(a.title).replace(/\s*[-–]\s*review$/i, "").replace(/\s*\(FULL GUIDE\)/i, ""), dek: tidy(clean(a.excerpt ?? "")), art: a.art, artAlt: clean(a.featured_image_alt ?? ""), artW: a.art_w, artH: a.art_h, tint: a.tint,
    date: pretty(a.published_at), iso: a.published_at, ...revised(a), read: a.reading_time ?? `${Math.ceil(words / 200)} min read`, words,
    section: SECTION[s.kind], sectionHref: `/${PATH[s.kind]}`, category: s.kind === "guides" ? clean(g.name ?? "") : clean(a.category?.name ?? ""), url: `${ORIGIN}/${PATH[s.kind]}/${slug}`, kind: s.kind, hw, difficulty: a.difficulty as string | undefined, level: LEVEL[a.difficulty] ?? 0, steps: (a.steps ?? []).filter((x: any) => x?.title || x?.description).map((x: any) => ({ ...x, image: abs(x.image) })) as any[],
    author: { name, avatar: a.author?.avatar_url, bio: clean(a.author?.bio ?? ""), href: `/author/${a.author?.author_slug || a.author?.username}`, initials: name.split(" ").map((w: string) => w[0]).join("").slice(0, 2) },
    game: g.slug ? { slug: g.slug, name: clean(g.name), cover: g.cover_url, released: pretty(released), upcoming: left != null && left > 0, plats, genres, world: w, media, still: w.screens[0]?.thumb, studios: w.studios, hours: w.hours, oc: g.critic_scores?.opencritic?.score ? { score: g.critic_scores.opencritic.score, tier: g.critic_scores.opencritic.tier } : null } : null,
    minutes: Math.max(1, parseInt(a.reading_time ?? "") || Math.ceil(words / 200)), video: a.featured_video_url ?? null,
    verdict: score != null ? { conclusion: clean(r.conclusion ?? ""), cta: r.cta ? String(r.cta).replace(/_/g, " ") : null, ratings: Object.entries(r.ratings ?? {}).filter(([, v]) => v != null && v !== "" && Number.isFinite(Number(v))).map(([k, v]) => [k, Number(v)] as [string, number]), pros: (r.pros ?? []).filter(Boolean), cons: (r.cons ?? []).filter(Boolean) } : null,
    comments: ((a.comments ?? []) as any[]).map(noteOf),
    related: form === "guide" ? others.slice(0, 4).map((x: any) => ({ title: clean(x.title).replace(/\s*\(FULL GUIDE\)/i, ""), img: abs(x.featured_image_url ?? x.image) ?? "", href: href(x.slug, "guides") }))
      : (a.related_articles ?? []).slice(0, 4).map((x: any) => ({ title: clean(x.title), img: x.featured_image_url, href: href(x.slug, s.kind === "tech" ? "tech" : /\/reviews\//.test(x.featured_image_url ?? "") ? "reviews" : "news") })),
  };
}
