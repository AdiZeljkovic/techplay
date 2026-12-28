import { api } from "./api";
import { clean, dayKey, shortDate } from "./format";
import { card, type GameCard } from "./games";
import { getReleases } from "./premiere";

export type CalQ = { month?: string; platform?: string; genre?: string; sort?: string };
export type Rel = GameCard & { on: string };
export type CalDay = { date: string; total: number; games: Rel[] };

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : v ? [v] : []);
const query = (q: CalQ) => { const p = new URLSearchParams(); for (const k of ["month", "platform", "genre", "sort"] as const) if (q[k] && (k !== "month" || /^\d{4}-(0[1-9]|1[0-2])$/.test(String(q[k])))) p.set(k, String(q[k])); return p.size ? `?${p}` : ""; };
const dayOf = (n: number) => new Date(Date.parse(`${dayKey(new Date())}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

function rel(x: any, today: string): Rel {
  const on = String(x.released ?? "").slice(0, 10);
  return { ...card({ ...x, name: clean(x.name), rating: null }), date: on ? shortDate(on) : "", on, genres: arr(x.genres).slice(0, 2).map(String), soon: on > today };
}

/* The homepage's Coming up list: the calendar's own most anticipated games of this month and the next two.
   They lead the days they land on. */
async function headliners(today: string): Promise<Rel[]> {
  const soon = await getReleases();
  return (soon as any[]).map((r) => { const on = dayOf(r.days); return { ...rel({ slug: r.slug, name: r.name, released: on, cover_url: r.art?.src }, today), plats: r.platforms === "TBC" ? "" : r.platforms }; });
}

export async function getCalendar(q: CalQ) {
  const d = (await api(`/calendar${query(q)}`, 900))?.data;
  if (!d?.month) return null;
  const today = dayKey(new Date()), key = d.month.key as string;
  const filtered = !!(q.platform || q.genre);
  const mine = filtered ? [] : (await headliners(today)).filter((h) => h.on.startsWith(key));
  /* Every day that has a release, with a count that matches its panel */
  const dates = [...new Set([...arr(d.days).map((x) => x.date as string), ...mine.map((h) => h.on)])].sort();
  const days: CalDay[] = await Promise.all(dates.map(async (date) => {
    const x = arr(d.days).find((y) => y.date === date), lift = mine.filter((h) => h.on === date), games = arr(x?.games).map((g) => rel(g, today)).filter((g) => !lift.some((h) => h.slug === g.slug));
    if (!lift.length) return { date, total: Number(x?.total ?? 0), games };
    const all = arr((await api(`/calendar/day/${date}`, 900))?.data?.games);
    return { date, total: all.filter((g) => !lift.some((h) => h.slug === g.slug)).length + lift.length, games: [...lift, ...games].slice(0, 2) };
  }));
  return {
    month: { key, label: d.month.label as string, year: d.month.year as number, previous: d.month.previous as string, next: d.month.next as string, current: !!d.month.is_current },
    /* led: the game most people follow */
    today, led: (arr(d.most_followed)[0]?.slug ?? "") as string, days,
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
