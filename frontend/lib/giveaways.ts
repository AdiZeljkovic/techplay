import { api, need, ORIGIN } from "./api";
import { clean } from "./format";
import { picture } from "./picture";

/* Giveaways in production's own shape (GiveawayController, GiveawayHubController). Nothing here is computed that the API does not send. */
export type Task = { id: number; type: string; title: string; description: string; points: number; url: string; required: boolean; daily: boolean };
export type Who = { username: string; avatar?: string };
export type Tier = { id: number; name: string; prize: string; winners: number; min: number; won: Who[] };
export type Gv = {
  slug: string; title: string; text: string; html: string; rules: string; image?: string; prizeImage?: string; size: { width: number; height: number } | null;
  prize: string; value: number; starts: string; ends: string; active: boolean; ended: boolean; soon: boolean; drawn: boolean;
  entries: number; goal: number; most: number; platform: string; prizeType: string; region: string; entryType: string;
  winners: Who[]; tasks: Task[]; tiers: Tier[]; status: string;
};
export type Facet = { value: string; label: string; count: number };
export type Hub = { stats: { active: number; prize_value: number; winners: number; participants: number }; facets: Record<string, Facet[]>; winners: { slug: string; title: string; prize: string; at: string; winner: Who }[] };
/* What GET my-entry, and every write on an entry, answers */
export type Entry = { total_points: number; referral_code: string; referral_count: number; win_chance: number; completed_task_ids: number[]; streak_days: number; can_claim_daily_bonus: boolean; won_prize: string | null };

/* Giveaway::FACET_LABELS */
export const LABEL: Record<string, Record<string, string>> = {
  platform: { pc: "PC", playstation: "PlayStation", xbox: "Xbox", nintendo: "Nintendo", multi: "Any platform" },
  prize_type: { hardware: "Hardware", game_key: "Game key", gift_card: "Gift card", subscription: "Subscription", merch: "Merch", bundle: "Bundle" },
  region: { worldwide: "Worldwide", eu: "Europe", ba: "Bosnia and Herzegovina", na: "North America" },
  entry_type: { free: "Free entry", members: "Members only", tasks: "Task based" },
};
export const FACETS = [["platform", "Platform"], ["prize_type", "Prize"], ["region", "Open to"], ["entry_type", "Entry"]] as const;
/* The streak milestones (GiveawayEntry::calculateStreakBonus) */
export const STREAK = [[3, 5], [7, 10], [14, 20], [30, 50]] as const;

/* The body comes from the admin's text editor. Only its plain tags stay, and only a real address on a link. */
const safe = (h: string) => h.replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi, (_, end: string, name: string, rest: string) => {
  const t = name.toLowerCase();
  if (!["p", "ul", "ol", "li", "strong", "em", "b", "i", "br", "h2", "h3", "blockquote", "a"].includes(t)) return "";
  const to = t === "a" && !end ? /href\s*=\s*["']((?:https?:\/\/|\/|mailto:)[^"'<>\s]*)["']/i.exec(rest)?.[1] : null;
  return `<${end}${t}${to ? ` href="${to}"${to.startsWith("http") ? ' rel="nofollow noopener" target="_blank"' : ""}` : ""}>`;
});
const DAY = 864e5;
const who = (w: any): Who[] => (w?.username ? [{ username: w.username, avatar: picture(w.avatar) ?? undefined }] : []);

function shape(g: any): Gv {
  const t = g.timing ?? {}, ends = String(t.ends_at ?? ""), left = Date.parse(ends) - Date.now(), art = picture(g.featured_image), prize = picture(g.prize?.image);
  const ended = !!t.has_ended || g.status === "ended" || g.status === "cancelled";
  const tiers: Tier[] = ((g.prize_tiers ?? []) as any[]).map((k) => ({ id: k.id, name: clean(k.tier_name), prize: clean(k.prize_description ?? ""), winners: Number(k.winner_count ?? 1), min: Number(k.min_points ?? 0), won: ((k.winners ?? []) as any[]).flatMap(who) }));
  const winners = g.winner?.username ? who(g.winner) : tiers.flatMap((k) => k.won);
  return {
    slug: g.slug, title: clean(g.title), text: clean(String(g.description ?? "").replace(/<[^>]+>/g, " ")), html: safe(String(g.description ?? "")), rules: clean(String(g.rules ?? "").replace(/<[^>]+>/g, " ")),
    image: art ?? prize ?? undefined, prizeImage: prize ?? art ?? undefined, size: art ? g.featured_image_size ?? null : null,
    prize: clean(g.prize?.name ?? ""), value: Number(g.prize?.value ?? 0), starts: String(t.starts_at ?? ""), ends,
    active: !!t.is_active && !ended, ended, soon: !ended && left > 0 && left < DAY, drawn: !!g.drawn || winners.length > 0,
    entries: Number(g.stats?.total_entries ?? 0), goal: Number(g.stats?.entry_goal ?? 0), most: Number(g.max_points ?? 0),
    platform: g.platform ?? "", prizeType: g.prize_type ?? "", region: g.region ?? "", entryType: g.entry_type ?? "",
    winners, tiers, status: g.status ?? "",
    tasks: ((g.tasks ?? []) as any[]).map((k) => ({ id: k.id, type: k.type, title: clean(k.title), description: clean(k.description ?? ""), points: Number(k.points ?? 1), url: /^(?:https?:\/\/|\/)/.test(k.url ?? "") ? k.url : "", required: !!k.is_required, daily: !!k.is_repeatable })),
  };
}

/* Every public giveaway, twelve to a page. A hundred and twenty is years of them. */
export async function getAll(): Promise<Gv[]> {
  const first = await api("/giveaways?status=all", 120), last = Math.min(10, Number(first?.meta?.last_page ?? 1));
  const rest = await Promise.all(Array.from({ length: Math.max(0, last - 1) }, (_, i) => api(`/giveaways?status=all&page=${i + 2}`, 120)));
  return [first, ...rest].flatMap((r) => (r?.data ?? []) as any[]).map(shape);
}

export async function getHub(): Promise<{ hub: Hub; list: Gv[] }> {
  const [h, list] = await Promise.all([api("/giveaways/hub", 120), getAll()]), d = h?.data ?? {};
  return {
    hub: { stats: { active: 0, prize_value: 0, winners: 0, participants: 0, ...(d.stats ?? {}) }, facets: d.facets ?? {}, winners: ((d.recent_winners ?? []) as any[]).filter((w) => w.winner?.username).map((w) => ({ slug: w.slug, title: clean(w.title), prize: clean(w.prize ?? ""), at: w.announced_at ?? "", winner: who(w.winner)[0] })) },
    list,
  };
}

export async function getGv(slug: string): Promise<Gv | null> {
  const g = (await need(`/giveaways/${encodeURIComponent(slug)}`, 60))?.data;
  return g?.slug ? shape(g) : null;
}

/* A member's own link: whoever enters through it pays them the referral task's points */
export const inviteLink = (slug: string, code: string) => `${ORIGIN}/giveaway/${slug}?ref=${code}`;
/* Where a link can be sent, and the address that opens each one with the words already in it */
export const NETS: [string, (link: string, words: string) => string][] = [
  ["WhatsApp", (l, w) => `https://wa.me/?text=${encodeURIComponent(`${w} ${l}`)}`],
  ["Viber", (l, w) => `viber://forward?text=${encodeURIComponent(`${w} ${l}`)}`],
  ["Telegram", (l, w) => `https://t.me/share/url?url=${encodeURIComponent(l)}&text=${encodeURIComponent(w)}`],
  ["Facebook", (l) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(l)}`],
  ["X", (l, w) => `https://twitter.com/intent/tweet?url=${encodeURIComponent(l)}&text=${encodeURIComponent(w)}`],
];

export const money = (v: number) => (v > 0 ? `€${v.toLocaleString("en-GB")}` : "");
export const facts = (g: Gv) => [["Platform", LABEL.platform[g.platform]], ["Prize", LABEL.prize_type[g.prizeType]], ["Open to", LABEL.region[g.region]], ["Entry", LABEL.entry_type[g.entryType]]].filter((f) => f[1]) as [string, string][];
