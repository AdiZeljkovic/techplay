import { api, need, SITE, STORAGE } from "./api";
import { clean, dayKey, daysBetween, longDate } from "./format";
import { tone, word } from "./article";
import { look, vivid } from "./game";

const PATH: Record<string, string> = { news: "news", reviews: "reviews", tech: "hardware", guides: "guides" };
export type Sec = { key: string; title: string; line: string; param: string; tint: string; cta: string; cats: Record<string, string> };

/* The same four sections the portal has. Path segment to API category, as in frontend/lib/categories.ts */
export const SECTIONS: Record<string, Sec> = {
  news: { key: "news", title: "Gaming News", line: "Breaking stories, analysis and interviews from across gaming.", param: "category", tint: "#2A1430", cta: "Read the story", cats: { gaming: "news-gaming", consoles: "news-consoles", pc: "news-pc", "movies-tv": "news-movies-tv", industry: "news-industry", "e-sport": "news-e-sport", opinions: "news-opinions", interviews: "news-interviews" } },
  reviews: { key: "reviews", title: "Game Reviews", line: "Played to the end, then written about honestly.", param: "category", tint: "#0F2130", cta: "Read the review", cats: { latest: "", "editors-choice": "reviews-editors-choice", "aaa-titles": "reviews-aaa-titles", "indie-gems": "reviews-indie-gems", retro: "reviews-retro" } },
  hardware: { key: "tech", title: "Hardware & Tech", line: "Hardware, handhelds and the machines the games run on.", param: "category", tint: "#2A1518", cta: "Read the story", cats: { news: "tech-tech-news", reviews: "tech-reviews", benchmarks: "tech-benchmarks", guides: "tech-guides" } },
  guides: { key: "guides", title: "Gaming Guides", line: "Walkthroughs, builds and the bits the game never explains.", param: "difficulty", tint: "#1C152E", cta: "Read the guide", cats: { beginner: "beginner", intermediate: "intermediate", advanced: "advanced" } },
};

/* A category's own page is called what people look for. Its tab, beside its neighbours, keeps the short name. */
const HEAD: Record<string, Record<string, string>> = {
  news: { gaming: "Video Game News", consoles: "Console News", pc: "PC Gaming News", "movies-tv": "Movie & TV News", industry: "Games Industry News", "e-sport": "Esports News", opinions: "Gaming Opinions", interviews: "Gaming Interviews" },
  reviews: { latest: "Latest Game Reviews", "editors-choice": "Editor's Choice Games", "aaa-titles": "AAA Game Reviews", "indie-gems": "Indie Game Reviews", retro: "Retro Game Reviews" },
  hardware: { news: "Tech News", reviews: "Hardware Reviews", benchmarks: "PC Benchmarks", guides: "Tech Guides" },
  guides: { beginner: "Beginner Guides", intermediate: "Intermediate Guides", advanced: "Advanced Guides" },
};

const abs = (u?: string | null) => (!u || /^https?:/.test(u) ? u ?? undefined : `${STORAGE}${u.replace(/^\//, "")}`);
const tidy = (t: string) => (!t || /[.!?…"”]$/.test(t) ? t : `${t.replace(/\s+\S*$/, "").replace(/[\s,;:–—-]+$/, "")}…`);
const titleCase = (s: string) => s.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

function item(x: any, key: string, today: string) {
  const score = x.review_score ? Number(x.review_score) : undefined;
  const iso = x.published_at ?? x.created_at, day = iso ? dayKey(new Date(iso)) : today;
  const age = daysBetween(day, today);
  const name = clean(x.author?.display_name ?? x.author?.name ?? x.author?.username ?? "");
  return {
    slug: x.slug, title: clean(x.title).replace(/\s*[-–]\s*review$/i, "").replace(/\s*\(FULL GUIDE\)/i, ""), dek: tidy(clean(x.excerpt ?? "")), img: abs(x.featured_image_url), label: clean(x.category?.name ?? ""),
    author: name, avatar: x.author?.avatar_url ?? x.author?.avatar, read: x.reading_time as string | undefined, href: `/${PATH[key] ?? "news"}/${x.slug}`, score, tone: score != null ? tone(score) : undefined, word: score != null ? word(score) : undefined,
    day, age, when: iso ? (age === 0 ? "Today" : age === 1 ? "Yesterday" : longDate(iso)) : "", difficulty: x.difficulty as string | undefined, small: false, game: x.game?.name ? clean(x.game.name) : undefined,
    /* the story's own colour, filled by paint(): the field a page top stands on */
    amb: "", tall: undefined as string | undefined,
  };
}
export type Item = ReturnType<typeof item>;

/* The stories of the hero stand on a colour taken from their own pictures, and a phone cuts those to a poster (tall); the cards need none */
export async function paint(items: (Item | undefined)[]) {
  await Promise.all(items.map(async (x) => { if (x?.img && !x.amb) [x.amb, x.tall] = await Promise.all([vivid(x.img), look(x.img, 180, 220)]); }));
}

/* Stories grouped the way a newsroom thinks: by day this week, then by month */
function byTime(list: Item[]) {
  const out: { label: string; items: Item[] }[] = [];
  for (const a of list) {
    const label = a.age <= 6 ? (a.age === 0 ? "Today" : a.age === 1 ? "Yesterday" : new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(`${a.day}T12:00:00Z`))) : new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${a.day}T12:00:00Z`));
    const g = out[out.length - 1];
    if (g?.label === label) g.items.push(a); else out.push({ label, items: [a] });
  }
  return out;
}

/* A writer's page: who they are, how much they wrote of each kind, and their stories newest first (AuthorController) */
const KIND: Record<string, string> = { news: "news", reviews: "reviews", review: "reviews", tech: "tech", guides: "guides" };
export async function getAuthor(slug: string, type: string, page: number) {
  const [a, list] = await Promise.all([need(`/authors/${encodeURIComponent(slug)}`, 900), api(`/authors/${encodeURIComponent(slug)}/articles?page=${page}${type !== "all" ? `&type=${type}` : ""}`, 300)]);
  if (!a?.author) return null;
  const today = dayKey(new Date()), rows: Item[] = (list?.data ?? []).map((x: any) => item(x, KIND[x.category?.type ?? "news"] ?? "news", today));
  const meta = list?.meta ?? list ?? {}, s = a.stats ?? {};
  const tabs = [["all", "Everything", s.total], ["news", "News", s.news], ["reviews", "Reviews", s.reviews], ["tech", "Hardware", s.tech], ["guides", "Guides", s.guides]].filter(([k, , n]) => k === "all" || Number(n) > 0) as [string, string, number][];
  const u = a.author;
  return { author: { name: clean(u.display_name ?? u.username), username: u.username as string, role: clean(u.role ?? ""), bio: clean(u.bio ?? u.tagline ?? ""), avatar: abs(u.avatar_url), cover: abs(u.cover_image), joined: u.joined_at as string | undefined, links: ((u.social_urls ?? []) as unknown[]).filter((l): l is string => typeof l === "string" && URL.canParse(l) && /^https?:/.test(l)) }, tabs, rows, groups: byTime(rows), pages: { current: meta.current_page ?? page, last: meta.last_page ?? 1 }, base: `/author/${slug}` };
}

export async function getSection(section: string, cat: string | undefined, page: number) {
  const c = SECTIONS[section];
  if (!c) return null;
  if (cat && !(cat in c.cats)) return null;
  const today = dayKey(new Date()), filter = cat ? c.cats[cat] : "";
  const [hub, list] = await Promise.all([api(`/newsroom/${c.key}`, 300), need(`/${c.key}?page=${page}${filter ? `&${c.param}=${filter}` : ""}`, 120)]);
  const h = hub?.data;
  const rows: Item[] = (list?.data ?? []).map((x: any) => item(x, c.key, today));
  const meta = list?.meta ?? list ?? {};
  const pages = { current: meta.current_page ?? page, last: meta.last_page ?? 1, total: meta.total ?? rows.length };
  const route = (slug: string) => Object.entries(c.cats).find(([, v]) => v === slug)?.[0];
  const tabs = (h?.categories ?? []).map((x: any) => ({ name: clean(x.name), count: x.count as number, path: route(x.slug) })).filter((t: any) => t.path);
  const name = cat ? HEAD[section]?.[cat] ?? titleCase(cat) : undefined;
  const first = page === 1;
  const lead = !first ? undefined : !cat && h?.featured ? rows.find((r) => r.slug === h.featured.slug) ?? item(h.featured, c.key, today) : rows[0];
  const rest = rows.filter((r) => r.slug !== lead?.slug);
  const side = first ? rest.slice(0, 3) : [];
  const flow = first ? rest.slice(3) : rest;
  const most = (h?.most_read ?? []).filter((x: any) => x.slug !== lead?.slug).slice(0, 5).map((x: any) => item(x, c.key, today));
  const games = section === "guides" ? Object.entries(rows.reduce((m: Record<string, Item[]>, r) => { const g = r.game ?? "More guides"; (m[g] ??= []).push(r); return m; }, {})).map(([game, items]) => ({ game, items })) : [];
  return { c, section, cat, name, lead, side, flow, groups: byTime(flow), rows, most, tabs, total: h?.stats?.articles as number | undefined, pages, games, base: `/${section}${cat ? `/${cat}` : ""}`, site: SITE };
}
