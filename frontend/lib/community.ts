import { api } from "./api";
import { clean, dayKey, daysBetween, shortDate } from "./format";
import { backdrop, tint } from "./game";
import { discord } from "./premiere";
import { PERIODS, STATS } from "@/app/community/rules";
import { rankTitle } from "./ranks";

/* The portal's own ladder (RankSeeder). One name, one threshold, one colour. */
export const RANKS = [
  ["Newcomer", 0, "#808080"], ["Player", 100, "#909090"], ["Rookie", 300, "#a0a0a0"], ["Bronze", 600, "#cd7f32"], ["Silver", 1000, "#c0c0c0"],
  ["Gold", 2000, "#ffd700"], ["Platinum", 3500, "#e5e4e2"], ["Diamond", 5000, "#b9f2ff"], ["Master", 7500, "#9c27b0"], ["Grandmaster", 10000, "#d500f9"],
  ["Challenger", 15000, "#ff1744"], ["Elite", 20000, "#ff5252"], ["Veteran", 30000, "#ff6d00"], ["Legend", 45000, "#ff9100"], ["Mythic", 60000, "#ffcc00"],
  ["Immortal", 80000, "#ffe57f"], ["Ascendant", 100000, "#00e5ff"], ["Radiant", 150000, "#2979ff"], ["Apex", 250000, "#3d5afe"], ["Eternal", 500000, "#651fff"],
].map(([name, xp, color]) => ({ name: rankTitle(name as string), xp: xp as number, color: color as string }));  /* shown with the proposed names, lib/ranks.ts */

export type Game = { slug: string; name: string; cover?: string; hours?: number };
export type Row = { pos: number; username: string; name: string; avatar?: string; rank: string; color: string; level: number; value: number; trend: number; games: number; rep: number };
export type Player = Row & { xp: number; tagline: string; left: number; pct: number; next: string; playing: Game[]; deepest: Game | null; hours: number; played: number; earned: number; total: number; art: { src: string; pos: string } | null; amb: string };

const real = (e: any) => !String(e?.username ?? "").startsWith("deleted_user_");

/* Removed accounts leave the board, and the places close up behind them */
const row = (e: any, i: number): Row => ({ pos: i + 1, username: e.username, name: clean(e.name || e.username), avatar: e.avatar_url || undefined, rank: rankTitle(e.rank_title ?? "Newcomer"), color: e.rank_color ?? "#808080", level: Number(e.level ?? 1), value: Number(e.value ?? 0), trend: Number(e.trend ?? 0), games: Number(e.games ?? 0), rep: Number(e.reputation ?? 0) });

export async function getBoard(type = "xp", period = "all") {
  const t = STATS.some(([k]) => k === type) ? type : "xp", p = PERIODS.some(([k]) => k === period) ? period : "all";
  const r = await api(`/leaderboard?type=${t}&period=${p}`, 300);
  const d = r?.data;
  return {
    type: t, period: p, label: (d?.label ?? "") as string, periodic: !!d?.periodic,
    rows: ((d?.entries ?? []) as any[]).filter(real).map(row),
    rising: ((d?.rising ?? []) as any[]).filter(real).slice(0, 5).map((x) => ({ username: x.username as string, name: clean(x.name || x.username), avatar: (x.avatar_url || undefined) as string | undefined, gain: Number(x.gain ?? 0) })),
  };
}

/* A game's widest picture, without the rest of the game page */
async function stage(slug: string) {
  const b = await api(`/games/${encodeURIComponent(slug)}/bundle`, 3600), g = b?.game;
  if (!g?.slug) return null;
  const shots = ((b.screenshots ?? []) as any[]).map((s) => (typeof s === "string" ? { image: s, width: 1280, height: 720 } : s)).filter((s) => s.image);
  const h = backdrop(g.slug, g.artworks ?? [], shots);
  return h ? { src: h.src, pos: h.pos, amb: h.tint || await tint(h.src), cover: (g.cover_url ?? g.cover ?? undefined) as string | undefined } : null;
}

/* A profile that is private stops here: no card, no hours, no games */
export async function getPlayer(r: Row, art = false, taken?: Set<string>): Promise<Player | null> {
  const u = await api(`/users/${encodeURIComponent(r.username)}`, 900);
  if (!u || u.is_private === true || u.can_view === false) return null;
  const xp = Number(u.user?.xp ?? r.value), at = RANKS.findLastIndex((x) => x.xp <= xp), here = RANKS[Math.max(at, 0)], up = RANKS[at + 1];
  const pc = u.player_card, game = (x: any): Game => ({ slug: x.slug, name: clean(x.name), cover: x.cover_url || undefined, hours: Number(x.hours_played ?? x.hours ?? 0) || undefined });
  const playing = ((u.playing_now ?? []) as any[]).filter((x) => x.cover_url).map(game), deepest = pc?.deepest?.slug ? game(pc.deepest) : null;
  let pic: Awaited<ReturnType<typeof stage>> = null;
  if (art) for (const g of [...playing.slice(0, 4), ...(deepest ? [deepest] : [])]) { if (taken?.has(g.slug)) continue; pic = await stage(g.slug); if (pic) { taken?.add(g.slug); break; } }
  return {
    ...r, xp, tagline: clean(u.user?.tagline ?? ""), next: up?.name ?? "", left: up ? up.xp - xp : 0, pct: up ? Math.round((xp - here.xp) / (up.xp - here.xp) * 100) : 100,
    playing, deepest, hours: Number(pc?.hours ?? 0), played: Number(pc?.games_played ?? 0), earned: Number(pc?.achievements?.earned ?? 0), total: Number(pc?.achievements?.total ?? 0),
    art: pic ? { src: pic.src, pos: pic.pos } : null, amb: pic?.amb ?? "#1A1420",
  };
}

const fresh = (t: any) => ({ slug: t.slug as string, title: clean(t.title).replace(/\s+Content:$/, ""), replies: Number(t.posts_count ?? 0), pinned: !!t.is_pinned, locked: !!t.is_locked, by: clean(t.author?.display_name ?? t.author?.name ?? t.author?.username ?? ""), username: (t.author?.username ?? "") as string, avatar: (t.author?.avatar_url ?? undefined) as string | undefined, board: clean(t.category?.name ?? ""), boardSlug: (t.category?.slug ?? "") as string, when: t.created_at ? shortDate(dayKey(new Date(t.created_at))) : "", year: String(t.created_at ?? "").slice(0, 4), at: String(t.last_activity_at ?? t.updated_at ?? t.created_at ?? "") });

/* The opening lines of a thread, as plain words */
async function gist(slug: string, max = 300) {
  const t = await api(`/forum/threads/${encodeURIComponent(slug)}`, 300);
  /* A heading ends its own sentence, so it does not run into the paragraph after it */
  const x = clean(String(t?.thread?.content ?? "").replace(/([^.:!?\s])\s*<\/(strong|h\d)>/g, "$1. ").replace(/<\/(p|li|strong|h\d)>/g, " ").replace(/<[^>]+>/g, "")).replace(/\$(\d+\w*)\$/g, "$1").replace(/\s+/g, " ").trim();
  return { text: x.length > max ? x.slice(0, max - 3).replace(/\s\S*$/, "").replace(/[\s.,:;!?]+$/, "") + "…" : x, locked: !!t?.thread?.is_locked };
}

export async function getForum(deep = false) {
  const [cats, open, stats] = await Promise.all([api("/forum/categories", 300), api("/forum/unanswered", 300), api("/forum/stats", 300)]);
  const list = (x: any): any[] => (Array.isArray(x) ? x : x?.data ?? []);
  const groups = list(cats).map((g: any) => ({
    name: clean(g.name), slug: g.slug as string,
    boards: ((g.children ?? []) as any[]).map((c) => ({ name: clean(c.name), slug: c.slug as string, text: clean(c.description ?? ""), threads: Number(c.threads_count ?? 0), posts: Number(c.posts_count ?? 0), latest: c.latest_thread ? { excerpt: "", locked: false, title: clean(c.latest_thread.title).replace(/\s+Content:$/, ""), slug: c.latest_thread.slug as string, by: clean(c.latest_thread.author?.display_name ?? c.latest_thread.author?.username ?? ""), username: (c.latest_thread.author?.username ?? "") as string, avatar: (c.latest_thread.author?.avatar_url ?? undefined) as string | undefined, when: c.latest_thread.created_at ? shortDate(dayKey(new Date(c.latest_thread.created_at))) : "", year: String(c.latest_thread.created_at ?? "").slice(0, 4) } : null })),
  })).filter((g) => g.boards.length);
  /* The opening lines of each room's latest thread, for the room preview */
  if (deep) await Promise.all(groups.flatMap((g) => g.boards).map(async (b) => { if (!b.latest) return; const g = await gist(b.latest.slug); b.latest.locked = g.locked; b.latest.excerpt = g.text; }));
  return { groups, open: list(open).map(fresh), threads: Number(stats?.total_threads ?? 0), posts: Number(stats?.total_posts ?? 0), members: Number(stats?.members ?? 0), online: Number(stats?.online_users ?? 0) };
}

export async function getGiveaways() {
  const [hub, live] = await Promise.all([api("/giveaways/hub", 300), api("/giveaways?status=active", 300)]);
  const list: any[] = Array.isArray(live) ? live : live?.data ?? [];
  return {
    running: list.map((g) => ({ slug: g.slug as string, title: clean(g.title), text: clean(g.description ?? ""), art: (g.featured_image ?? g.prize?.image ?? undefined) as string | undefined, prize: clean(g.prize?.name ?? ""), ends: (g.timing?.ends_at ?? "") as string, image: (g.prize?.image ?? g.featured_image ?? undefined) as string | undefined, entries: Number(g.stats?.total_entries ?? 0), goal: Number(g.stats?.entry_goal ?? 0), platform: (g.platform ?? "") as string, region: (g.region ?? "") as string, entry: (g.entry_type ?? "") as string, sample: false })),
    winners: ((hub?.data?.recent_winners ?? hub?.recent_winners ?? []) as any[]).slice(0, 6),
  };
}

/* What the public profiles did lately, in plain words. Imports to Played and the badges everyone gets at sign-up say nothing, so they stay out. */
const SAYS: [RegExp, string, Beat["kind"]][] = [[/^Completed (.+)$/, "finished", "done"], [/^Added (.+) to Playing$/, "started playing", "play"], [/^Added (.+) to Backlog$/, "put on the backlog", "shelf"], [/^Unlocked achievement: (.+)$/, "unlocked", "badge"]];
const BORING = /^(Early Adopter|Verified Gamer|Shelf Starter|Friendly)$/;
export type Beat = { name: string; username: string; avatar?: string; rank: string; verb: string; what: string; slug: string; kind: "done" | "play" | "shelf" | "badge"; at: string; when: string; art?: { src: string; pos: string }; amb?: string; cover?: string };
const ago = (d: number) => d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;

async function getPulse(cards: Player[], today: string) {
  const logs = await Promise.all(cards.slice(0, 10).map(async (p) => {
    const r = await api(`/users/${encodeURIComponent(p.username)}/activity`, 300), out: Beat[] = [];
    for (const a of (r?.data?.items ?? []) as any[]) {
      for (const [re, verb, kind] of SAYS) {
        const m = re.exec(clean(String(a.title ?? ""))), day = String(a.created_at ?? "").slice(0, 10);
        if (!m || !day || BORING.test(m[1])) continue;
        const gap = daysBetween(day, today);
        if (gap > 30) continue;
        out.push({ name: p.name, username: p.username, avatar: p.avatar, rank: p.rank, verb, what: m[1], slug: String(a.url ?? "").startsWith("/games/") ? String(a.url).slice(7) : "", kind, at: String(a.created_at), when: ago(gap) });
      }
    }
    return out.slice(0, 3);
  }));
  /* Newest first, but never the same person twice in a row */
  const queue = logs.flat().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 18), beats: Beat[] = [];
  while (queue.length && beats.length < 14) { const i = queue.findIndex((b) => b.username !== beats.at(-1)?.username); beats.push(...queue.splice(Math.max(i, 0), 1)); }
  /* The moments big enough to fill a screen: finished and started, one per player where possible */
  const seen = new Set<string>(), games = new Set<string>(), big: Beat[] = [];
  for (const b of [...beats].sort((x, y) => (x.kind === "done" ? 0 : 1) - (y.kind === "done" ? 0 : 1))) {
    if (big.length >= 6 || !b.slug || b.kind === "shelf" || b.kind === "badge" || seen.has(b.username) || games.has(b.slug)) continue;
    const pic = await stage(b.slug);
    if (!pic) continue;
    seen.add(b.username); games.add(b.slug); big.push({ ...b, art: { src: pic.src, pos: pic.pos }, amb: pic.amb, cover: pic.cover });
  }
  return { beats, big: big.sort((a, b) => b.at.localeCompare(a.at)) };
}

/* Each room dresses in what it talks about: the latest story that fits, or a game members are on */
/* Hardware news led with keynote photos of real people, so the hardware rooms took a face. Every room keeps one clean game picture instead, with no logo baked into it. */
const FITS: Record<string, RegExp> = {};
const HOMES: Record<string, string> = { "news-announcements": "grand-theft-auto-vi", "feedback-support": "helldivers-2", "the-lounge": "red-dead-redemption-2", "general-gaming": "elden-ring", "user-reviews": "baldurs-gate-3-digital-deluxe-edition", "pc-builds": "cyberpunk-2077", consoles: "the-witcher-3-wild-hunt" };
export async function getRoomArt(players: Player[]) {
  /* Interviews and tech-world news lead with a real person's face, which is no backdrop for a room */
  const r = await api("/feed/latest?per_page=40", 900), items = ((r?.data?.items ?? []) as any[]).filter((x) => x.featured_image_url && x.section !== "tech" && !/^["“]|\bsays\b|\bon designing\b/i.test(x.title));
  const art: Record<string, { src: string; pos: string }> = {}, used = new Set<string>(), spare = players.flatMap((p) => p.art ? [p.art] : []);
  for (const [room, re] of Object.entries(FITS)) { const hit = items.find((x) => re.test(x.title) && !used.has(x.featured_image_url)); if (hit) { used.add(hit.featured_image_url); art[room] = { src: hit.featured_image_url, pos: "50% 40%" }; } }
  for (const [room, slug] of Object.entries(HOMES)) { const b = backdrop(slug, [], []); if (b) art[room] = { src: b.src, pos: b.pos }; }
  return { art, fallback: spare[0] ?? null };
}

export async function getLobby() {
  const today = dayKey(new Date());
  const [board, sn, invite, forum, gifts] = await Promise.all([getBoard(), api("/seasons/active", 3600), discord(), getForum(), getGiveaways()]);
  const s = sn?.data ?? { name: "Season 2: Overdrive", description: "From a shelf to a voice, the season that asks you to say something.", end_date: "2026-12-31", bounty_multiplier: 1.25 };
  const [label, title] = String(s.name).split(/:\s*/);
  const top = board.rows.slice(0, 14);
  const bare = (await Promise.all(top.map((r) => getPlayer(r)))).filter((p): p is Player => !!p);
  /* One after another, so no two players in the line-up stand in front of the same game */
  const taken = new Set<string>(), cards: Player[] = [];
  for (const [i, p] of bare.entries()) cards.push(i < 8 ? (await getPlayer(p, true, taken)) ?? p : p);
  const [pulse, rooms] = await Promise.all([getPulse(cards, today), getRoomArt(cards)]);
  /* What the public profiles are playing, the same game gathered under everyone on it */
  const wall = new Map<string, Game & { who: { name: string; username: string; avatar?: string }[] }>();
  for (const p of cards) for (const g of p.playing.slice(0, 3)) { const hit = wall.get(g.slug) ?? { ...g, who: [] }; hit.who.push({ name: p.name, username: p.username, avatar: p.avatar }); wall.set(g.slug, hit); }
  const end = String(s.end_date ?? s.ends_at ?? "2026-12-31").slice(0, 10);
  return {
    season: { label, title, line: clean(s.description).replace(/\s+[—–]\s+/, ", ").replace(/\.$/, ""), ends: `${end}T23:59:59`, endText: shortDate(end), days: daysBetween(today, end), bounty: Math.round((Number(s.bounty_multiplier ?? 1) - 1) * 100) },
    players: cards.filter((p) => p.art).slice(0, 6),
    top: board.rows.slice(0, 3),
    ladder: RANKS.map((r) => ({ ...r, who: board.rows.filter((x) => x.rank === r.name).map((x) => ({ name: x.name, username: x.username, avatar: x.avatar })) })),
    wall: [...wall.values()].sort((a, b) => b.who.length - a.who.length).slice(0, 12),
    people: cards.map((p) => ({ name: p.name, username: p.username, avatar: p.avatar, rank: p.rank, level: p.level, playing: p.playing[0]?.name ?? "" })), rising: board.rising, discord: invite, forum, pulse, rooms, gifts: { running: gifts.running.length, first: gifts.running[0] ?? null },
  };
}
