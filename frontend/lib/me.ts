import { clean } from "./format";
import { asset, xpForLevel } from "./profile";
import { trophyArt } from "./trophies";

/* The signed-in member as their own profile reports them (GET /users/{username} with their token), in the shape the header, the
   front page and the rank screen draw. */
export type Me = {
  id: number; username: string; name: string; first: string; avatar: string | null; staff: boolean;
  level: number; xp: number; toNext: number; pct: number;
  rank: string; rankMin: number; next: string | null; nextMin: number;
  games: number; backlog: number; finished: number; ach: number; achTotal: number;
  playing: { name: string; slug: string; cover: string | null }[];
  lastAch: { name: string; icon: string; at: string } | null;
};

export function meFrom(x: any): Me | null {
  const u = x?.data ?? x;
  if (!u?.stats || !u?.user) return null;
  const level = Number(u.stats.level ?? 1), xp = Number(u.stats.xp ?? 0), lo = xpForLevel(level), hi = xpForLevel(level + 1);
  const name = String(u.user.display_name || u.user.name || u.user.username), here = u.user.rank ?? u.standing?.rank, up = u.next_rank ?? u.standing?.next_rank;
  const last = ((u.achievements ?? []) as any[]).filter((a) => a.is_unlocked && a.unlocked_at).sort((a, b) => String(b.unlocked_at).localeCompare(String(a.unlocked_at)))[0];
  return {
    id: Number(u.user.id ?? 0), username: String(u.user.username), name, first: name.split(" ")[0], avatar: asset(u.user.avatar_url), staff: u.is_staff === true,
    level, xp, toNext: Math.max(0, hi - xp), pct: Math.max(0, Math.min(100, Math.round(((xp - lo) / Math.max(1, hi - lo)) * 100))),
    rank: here?.name ?? "Newcomer", rankMin: Number(here?.min_xp ?? 0), next: up?.name ?? null, nextMin: Number(up?.min_xp ?? 0),
    games: Number(u.stats.games_count ?? 0), backlog: Number(u.stats.backlog_count ?? 0), finished: Number(u.stats.completed_count ?? 0),
    ach: Number(u.stats.achievements_count ?? 0), achTotal: Number(u.stats.achievements_total ?? 0),
    playing: ((u.playing_now ?? []) as any[]).slice(0, 3).map((p) => ({ name: clean(p.name), slug: String(p.slug), cover: p.cover_url ?? null })),
    lastAch: last ? { name: String(last.name), icon: trophyArt(last.icon_path) ?? asset(last.icon_path) ?? "", at: String(last.unlocked_at) } : null,
  };
}
