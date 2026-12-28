import { api } from "./api";
import { clean } from "./format";

/* Giveaways in production's own shape (GiveawayController, GiveawayHubController). Nothing here is computed that the API does not send,
   except the win chance, which is the API's own formula (GiveawayEntry::win_chance: your points over the pool). */
export type Task = { id: number; type: string; title: string; description: string; points: number; url: string; required: boolean; daily: boolean };
export type Tier = { id: number; name: string; prize: string; winners: number; min: number };
export type Who = { username: string; avatar?: string };
export type Gv = {
  slug: string; title: string; text: string; html: string; rules: string; image?: string; prizeImage?: string;
  prize: string; value: number; starts: string; ends: string; active: boolean; ended: boolean; soon: boolean;
  entries: number; goal: number; pool: number; platform: string; prizeType: string; region: string; entryType: string;
  winner: Who | null; tasks: Task[]; tiers: Tier[]; status: string; sample: boolean;
};
export type Facet = { value: string; label: string; count: number };
export type Hub = { stats: { active: number; prize_value: number; winners: number; participants: number }; facets: Record<string, Facet[]>; winners: { slug: string; title: string; prize: string; at: string; winner: Who }[]; sample: boolean };

/* Giveaway::FACET_LABELS */
export const LABEL: Record<string, Record<string, string>> = {
  platform: { pc: "PC", playstation: "PlayStation", xbox: "Xbox", nintendo: "Nintendo", multi: "Any platform" },
  prize_type: { hardware: "Hardware", game_key: "Game key", gift_card: "Gift card", subscription: "Subscription", merch: "Merch", bundle: "Bundle" },
  region: { worldwide: "Worldwide", eu: "Europe", ba: "Bosnia and Herzegovina", na: "North America" },
  entry_type: { free: "Free entry", members: "Members only", tasks: "Task based" },
};
export const FACETS = [["platform", "Platform"], ["prize_type", "Prize"], ["region", "Open to"], ["entry_type", "Entry"]] as const;
/* The streak milestones (config/giveaway.php) */
export const STREAK = [[3, 5], [7, 10], [14, 20], [30, 50]] as const;

const safe = (h: string) => h.replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, "").replace(/<(?!\/?(p|ul|ol|li|strong|em|b|i|br|h3|a)\b)[^>]*>/gi, "").replace(/\son\w+="[^"]*"/gi, "");
const DAY = 864e5;

function shape(g: any, sample = false): Gv {
  const t = g.timing ?? {}, ends = String(t.ends_at ?? g.ends_at ?? ""), left = Date.parse(ends) - Date.now();
  const ended = !!t.has_ended || g.status === "ended" || g.status === "cancelled";
  return {
    slug: g.slug, title: clean(g.title), text: clean(String(g.description ?? "").replace(/<[^>]+>/g, " ")), html: safe(String(g.description ?? "")), rules: clean(g.rules ?? ""),
    image: g.featured_image ?? g.prize?.image ?? undefined, prizeImage: g.prize?.image ?? g.featured_image ?? undefined,
    prize: clean(g.prize?.name ?? ""), value: Number(g.prize?.value ?? 0), starts: String(t.starts_at ?? ""), ends,
    active: !!t.is_active && !ended, ended, soon: !ended && left > 0 && left < DAY,
    entries: Number(g.stats?.total_entries ?? 0), goal: Number(g.stats?.entry_goal ?? 0), pool: Number(g.stats?.total_points_pool ?? 0),
    platform: g.platform ?? "", prizeType: g.prize_type ?? "", region: g.region ?? "", entryType: g.entry_type ?? "",
    winner: g.winner?.username ? { username: g.winner.username, avatar: g.winner.avatar ?? undefined } : null,
    tasks: ((g.tasks ?? []) as any[]).map((k) => ({ id: k.id, type: k.type, title: clean(k.title), description: clean(k.description ?? ""), points: Number(k.points ?? 1), url: k.url ?? "", required: !!(k.is_required ?? k.required), daily: !!(k.is_repeatable ?? k.daily) })),
    tiers: ((g.prize_tiers ?? []) as any[]).map((k) => ({ id: k.id, name: clean(k.tier_name), prize: clean(k.prize_description ?? ""), winners: Number(k.winner_count ?? 1), min: Number(k.min_points ?? 0) })),
    status: g.status ?? "", sample,
  };
}

/* A labelled sample, so the whole road (enter, tasks, draw, the crate) can be judged while production runs none.
   The games are real, the giveaways are not, and every page that shows them says so. Winners are the Social Hub's made-up cast. */
const at = (d: number) => new Date(Date.now() + d * DAY).toISOString();
const SAMPLE_TASKS: Task[] = [
  { id: 1, type: "discord_join", title: "Join the TechPlay Discord", description: "Say hello in the giveaway channel.", points: 5, url: "https://discord.gg/", required: true, daily: false },
  { id: 2, type: "youtube_subscribe", title: "Subscribe on YouTube", description: "Reviews and trailers, a few a week.", points: 3, url: "https://www.youtube.com/", required: false, daily: false },
  { id: 3, type: "visit_url", title: "Read our Elden Ring page", description: "Everything we know about the game, in one place.", points: 2, url: "/games/elden-ring", required: false, daily: false },
  { id: 4, type: "share_giveaway", title: "Share this giveaway", description: "", points: 5, url: "", required: false, daily: false },
  { id: 5, type: "daily_visit", title: "Check in every day", description: "One point a day, every day it runs.", points: 1, url: "", required: false, daily: true },
  { id: 6, type: "referral", title: "Bring a friend", description: "", points: 5, url: "", required: false, daily: false },
];
const RAW = [
  { slug: "sample-elden-ring", title: "Elden Ring for your PC", description: "<p>One Steam key for Elden Ring, the full game. Enter, do a few tasks, and every point you earn is one more ticket in the draw.</p><p>The key goes to one winner, drawn at random from everyone with at least one point.</p>", rules: "One entry per account. Points are capped at 100 per person. The winner is drawn at random, weighted by points, after entries close, and is contacted through TechPlay about claiming the prize. Sample giveaway, not real.", featured_image: "/art/stage/elden-ring.webp", prize: { name: "Elden Ring, Steam key", value: 40, image: "/art/stage/elden-ring.webp" }, timing: { starts_at: at(-3), ends_at: at(5.3), is_active: true, has_ended: false }, stats: { total_entries: 214, entry_goal: 500, total_points_pool: 2960 }, platform: "pc", prize_type: "game_key", region: "worldwide", entry_type: "tasks", status: "active", tasks: SAMPLE_TASKS, prize_tiers: [] },
  { slug: "sample-helldivers", title: "Helldivers 2, two copies", description: "<p>Two PlayStation 5 copies of Helldivers 2, one each for two winners. Bring the friend you want to drop with.</p>", rules: "Two winners, one copy each. Sample giveaway, not real.", featured_image: "/art/stage/helldivers-2.webp", prize: { name: "Helldivers 2, PS5", value: 80, image: "/art/stage/helldivers-2.webp" }, timing: { starts_at: at(-9), ends_at: at(.7), is_active: true, has_ended: false }, stats: { total_entries: 311, entry_goal: 300, total_points_pool: 4120 }, platform: "playstation", prize_type: "game_key", region: "eu", entry_type: "tasks", status: "active", tasks: SAMPLE_TASKS.filter((k) => k.id !== 3), prize_tiers: [{ id: 1, tier_name: "Drop squad", prize_description: "Helldivers 2 for PS5", winner_count: 2, min_points: 0 }] },
  { slug: "sample-witcher", title: "The Witcher 3, Complete Edition", description: "<p>The Complete Edition on GOG, with both expansions. For members only.</p>", rules: "Members only. Sample giveaway, not real.", featured_image: "/art/stage/the-witcher-3-wild-hunt.webp", prize: { name: "The Witcher 3 Complete, GOG", value: 50, image: "/art/stage/the-witcher-3-wild-hunt.webp" }, timing: { starts_at: at(-1), ends_at: at(12.4), is_active: true, has_ended: false }, stats: { total_entries: 58, entry_goal: 0, total_points_pool: 610 }, platform: "pc", prize_type: "game_key", region: "worldwide", entry_type: "members", status: "active", tasks: SAMPLE_TASKS.filter((k) => k.id !== 3), prize_tiers: [] },
  { slug: "sample-hollow-knight", title: "Hollow Knight on Switch", description: "<p>Hollow Knight for Nintendo Switch.</p>", rules: "Sample giveaway, not real.", featured_image: "/art/stage/hollow-knight.webp", prize: { name: "Hollow Knight, eShop code", value: 15, image: "/art/stage/hollow-knight.webp" }, timing: { starts_at: at(-30), ends_at: at(-16), is_active: false, has_ended: true }, stats: { total_entries: 402, entry_goal: 400, total_points_pool: 5230 }, platform: "nintendo", prize_type: "game_key", region: "worldwide", entry_type: "free", status: "ended", winner: { username: "Mira", avatar: "/social/mira.webp" }, tasks: SAMPLE_TASKS.filter((k) => k.id !== 3), prize_tiers: [] },
  { slug: "sample-cyberpunk", title: "Cyberpunk 2077 with Phantom Liberty", description: "<p>Cyberpunk 2077 and Phantom Liberty on Steam.</p>", rules: "Sample giveaway, not real.", featured_image: "/art/stage/cyberpunk-2077.webp", prize: { name: "Cyberpunk 2077 + Phantom Liberty, Steam", value: 60, image: "/art/stage/cyberpunk-2077.webp" }, timing: { starts_at: at(-60), ends_at: at(-41), is_active: false, has_ended: true }, stats: { total_entries: 655, entry_goal: 0, total_points_pool: 8110 }, platform: "pc", prize_type: "bundle", region: "worldwide", entry_type: "tasks", status: "ended", winner: { username: "Raven", avatar: "/social/raven.webp" }, tasks: SAMPLE_TASKS.filter((k) => k.id !== 3), prize_tiers: [] },
];
export const samples = () => RAW.map((g) => shape(g, true));
function sampleHub(list: Gv[]): Hub {
  const facets: Record<string, Facet[]> = {};
  for (const [k] of FACETS) { const c = new Map<string, number>(); for (const g of list) { const v = k === "prize_type" ? g.prizeType : k === "entry_type" ? g.entryType : (g as any)[k]; if (v) c.set(v, (c.get(v) ?? 0) + 1); } facets[k] = [...c].map(([value, count]) => ({ value, label: LABEL[k][value] ?? value, count })); }
  return { stats: { active: list.filter((g) => g.active).length, prize_value: list.filter((g) => g.active).reduce((a, g) => a + g.value, 0), winners: list.filter((g) => g.winner).length, participants: 538 }, facets, winners: list.filter((g) => g.winner).map((g) => ({ slug: g.slug, title: g.title, prize: g.prize, at: g.ends, winner: g.winner! })), sample: true };
}

export async function getHub(sample: boolean): Promise<{ hub: Hub; list: Gv[] }> {
  if (sample) { const list = samples(); return { hub: sampleHub(list), list }; }
  const [h, all] = await Promise.all([api("/giveaways/hub", 300), api("/giveaways?status=all", 300)]);
  const d = h?.data ?? h ?? {};
  return {
    hub: { stats: { active: 0, prize_value: 0, winners: 0, participants: 0, ...(d.stats ?? {}) }, facets: d.facets ?? {}, winners: ((d.recent_winners ?? []) as any[]).filter((w) => w.winner?.username).map((w) => ({ slug: w.slug, title: clean(w.title), prize: clean(w.prize ?? ""), at: w.announced_at ?? "", winner: { username: w.winner.username, avatar: w.winner.avatar ?? undefined } })), sample: false },
    list: ((all?.data ?? []) as any[]).map((g) => shape(g)),
  };
}

export async function getGv(slug: string): Promise<Gv | null> {
  if (slug.startsWith("sample-")) return samples().find((g) => g.slug === slug) ?? null;
  const r = await api(`/giveaways/${encodeURIComponent(slug)}`, 120), g = r?.data ?? r;
  return g?.slug ? shape(g) : null;
}

export const money = (v: number) => (v > 0 ? `€${v.toLocaleString("en-GB")}` : "");
export const facts = (g: Gv) => [["Platform", LABEL.platform[g.platform]], ["Prize", LABEL.prize_type[g.prizeType]], ["Open to", LABEL.region[g.region]], ["Entry", LABEL.entry_type[g.entryType]]].filter((f) => f[1]) as [string, string][];
