import { api } from "./api";

/* The live Taste Match needs a sign-in, so the same sum runs here on two public shelves. Weights and verdicts are TasteMatchService's. */
const MIN = 3, W = { genres: .5, library: .3, platforms: .2 };
type Tally = Record<string, number>;
type Shelf = { games: number[]; byId: Map<number, any>; genres: Tally; platforms: Tally };

async function shelf(u: string): Promise<Shelf> {
  const at = (n: number) => api<any>(`/users/${encodeURIComponent(u)}/collection?page_size=60&page=${n}`, 900);
  const first = await at(1), last = first?.pagination?.last_page ?? 1;
  const rest = await Promise.all(Array.from({ length: Math.min(last, 20) - 1 }, (_, i) => at(i + 2)));
  const rows = [first, ...rest].flatMap((r) => r?.data ?? []).filter((e: any) => e.status !== "wishlist" && e.game);
  const s: Shelf = { games: [], byId: new Map(), genres: {}, platforms: {} };
  for (const e of rows) {
    s.games.push(e.game.id); s.byId.set(e.game.id, e.game);
    for (const n of e.game.genres ?? []) s.genres[n] = (s.genres[n] ?? 0) + 1;
    for (const n of e.game.platforms ?? []) s.platforms[n] = (s.platforms[n] ?? 0) + 1;
  }
  return s;
}

function cosine(a: Tally, b: Tally) {
  let dot = 0; for (const k in a) if (b[k]) dot += a[k] * b[k];
  const mag = (t: Tally) => Math.sqrt(Object.values(t).reduce((s, n) => s + n * n, 0));
  return dot && mag(a) && mag(b) ? Math.min(1, dot / (mag(a) * mag(b))) : 0;
}
const jaccard = (a: number[], b: number[]) => { const A = new Set(a), n = b.filter((x) => A.has(x)).length, u = new Set([...a, ...b]).size; return u ? n / u : 0; };
function top(a: Tally, b: Tally, only: boolean, most = 4) {
  return Object.entries(a).filter(([k]) => only ? !b[k] : !!b[k]).map(([name, n]) => ({ name, count: only ? n : Math.min(n, b[name]) })).sort((x, y) => y.count - x.count).slice(0, most);
}
const verdict = (s: number) => s >= 75 ? "Same wavelength" : s >= 55 ? "Plenty in common" : s >= 35 ? "Some overlap" : s >= 15 ? "Different tastes" : "Opposites";

export async function taste(me: string, them: string) {
  if (me.toLowerCase() === them.toLowerCase()) return { comparable: false, reason: "self" };
  const [a, b] = await Promise.all([shelf(me), shelf(them)]);
  if (a.games.length < MIN || b.games.length < MIN) return { comparable: false, reason: "too_small", needed: MIN, yours_is_short: a.games.length < MIN };
  const g = cosine(a.genres, b.genres), l = jaccard(a.games, b.games), pl = cosine(a.platforms, b.platforms), score = Math.round((g * W.genres + l * W.library + pl * W.platforms) * 100);
  const mine = new Set(a.games), both = b.games.filter((x) => mine.has(x));
  const shared = both.map((i) => a.byId.get(i)).sort((x, y) => (y.rating ?? 0) - (x.rating ?? 0)).slice(0, 6).map((x) => ({ slug: x.slug, name: x.name, cover_url: x.cover_url }));
  return {
    comparable: true, score, verdict: verdict(score),
    breakdown: [{ key: "genres", label: "Taste in genres", weight: 50, percent: Math.round(g * 100) }, { key: "library", label: "Games in common", weight: 30, percent: Math.round(l * 100) }, { key: "platforms", label: "Where you play", weight: 20, percent: Math.round(pl * 100) }],
    shared_games: shared, shared_genres: top(a.genres, b.genres, false), they_love: top(b.genres, a.genres, true), you_love: top(a.genres, b.genres, true),
    counts: { yours: a.games.length, theirs: b.games.length, shared: both.length },
  };
}
