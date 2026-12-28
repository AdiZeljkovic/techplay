import { api } from "./api";
import { backdrop, tint } from "./game";
import { clean, dayKey, shortDate } from "./format";
import { card, type GameCard } from "./games";
import { getPremiere } from "./premiere";
import { ratio } from "./shape";

export type CalQ = { month?: string; platform?: string; genre?: string; sort?: string };
export type Rel = GameCard & { on: string; genres: string[]; soon: boolean; big?: boolean };
export type CalDay = { date: string; total: number; games: Rel[] };

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : v ? [v] : []);
const query = (q: CalQ) => { const p = new URLSearchParams(); for (const k of ["month", "platform", "genre", "sort"] as const) if (q[k]) p.set(k, String(q[k])); return p.size ? `?${p}` : ""; };
const dayOf = (n: number) => new Date(Date.parse(`${dayKey(new Date())}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

function rel(x: any, today: string): Rel {
  const on = String(x.released ?? "").slice(0, 10);
  return { ...card({ ...x, name: clean(x.name), rating: null }), date: on ? shortDate(on) : "", on, genres: arr(x.genres).slice(0, 2).map(String), soon: on > today };
}
const sized = async <T extends { cover?: string; r: number }>(l: T[]) => { await Promise.all(l.map(async (g) => { g.r = await ratio(g.cover); })); return l; };

/* The homepage's Coming up list: the calendar's own most anticipated games of this month and the next two.
   They lead the days they land on. */
async function headliners(today: string): Promise<Rel[]> {
  const d = await getPremiere();
  return (d.releases as any[]).map((r) => { const on = dayOf(r.days); return { ...rel({ slug: r.slug, name: r.name, released: on, cover_url: r.art?.src }, today), plats: r.platforms === "TBC" ? "" : r.platforms, r: 1.78, big: !!r.big }; });
}

export async function getCalendar(q: CalQ) {
  const d = (await api(`/calendar${query(q)}`, 900))?.data;
  if (!d?.month) return null;
  const today = dayKey(new Date()), key = d.month.key as string;
  const filtered = !!(q.platform || q.genre);
  const mine = filtered ? [] : (await headliners(today)).filter((h) => h.on.startsWith(key));
  const lead = mine.find((h) => h.big && h.on >= today) ?? mine.find((h) => h.on >= today) ?? mine[0];
  const top = lead ?? (d.hero ? rel(d.hero, today) : null);
  let art: { src: string; pos: string } | null = null, amb = "#131A2C";
  if (top) {
    if (top.cover?.startsWith("/")) art = { src: top.cover, pos: top.slug === "grand-theft-auto-vi" ? "60% 20%" : "50% 30%" };
    const b = art ? null : await api(`/games/${encodeURIComponent(top.slug)}/bundle`, 3600);
    const own = backdrop(top.slug, arr(b?.game?.artworks), arr(b?.screenshots).filter((s) => typeof s !== "string"));
    if (own) art = { src: own.src, pos: own.pos };
    amb = own?.tint || await tint(art?.src ?? top.cover ?? "");
  }
  /* Every day that has a release, with a count that matches its panel */
  const dates = [...new Set([...arr(d.days).map((x) => x.date as string), ...mine.map((h) => h.on)])].sort();
  const days: CalDay[] = await Promise.all(dates.map(async (date) => {
    const x = arr(d.days).find((y) => y.date === date), lift = mine.filter((h) => h.on === date), games = arr(x?.games).map((g) => rel(g, today)).filter((g) => !lift.some((h) => h.slug === g.slug));
    if (!lift.length) return { date, total: Number(x?.total ?? 0), games };
    const all = arr((await api(`/calendar/day/${date}`, 900))?.data?.games);
    return { date, total: all.filter((g) => !lift.some((h) => h.slug === g.slug)).length + lift.length, games: [...lift, ...games].slice(0, 2) };
  }));
  const seen = new Set<string>();
  const once = (l: Rel[]) => l.filter((g) => g.cover && !seen.has(g.slug) && !!seen.add(g.slug));
  const big = await sized(once([...mine, ...arr(d.most_anticipated).map((g) => rel(g, today))]).slice(0, 10));
  const next = await sized(once(arr(d.most_followed).map((g) => rel(g, today))).slice(0, 10));
  return {
    month: { key, label: d.month.label as string, year: d.month.year as number, previous: d.month.previous as string, next: d.month.next as string, current: !!d.month.is_current },
    showing: filtered ? Number(d.stats?.showing ?? 0) : days.reduce((n, x) => n + x.total, 0), today, top, art, amb, big, next, days,
    platforms: arr(d.platform_breakdown).map((p) => ({ value: p.key as string, label: p.label as string, count: Number(p.count) })),
    genres: arr(d.genres).slice(0, 14).map((g) => ({ value: g.name as string, label: g.name as string, count: Number(g.count) })),
  };
}
export type Cal = NonNullable<Awaited<ReturnType<typeof getCalendar>>>;

export async function getDay(date: string, q: CalQ) {
  const d = (await api(`/calendar/day/${encodeURIComponent(date)}${query({ platform: q.platform, genre: q.genre })}`, 900))?.data;
  if (!d) return null;
  const today = dayKey(new Date());
  const filtered = !!(q.platform || q.genre);
  const mine = filtered ? [] : (await headliners(today)).filter((h) => h.on === date);
  const rest = arr(d.games).map((g) => rel(g, today)).filter((g) => !mine.some((h) => h.slug === g.slug));
  return { date, games: [...mine, ...rest] };
}
