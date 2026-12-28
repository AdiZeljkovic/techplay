import { api, SITE } from "./api";
import { clean, dayKey, daysBetween, shortDate } from "./format";
import { tone, word } from "./article";
import seed from "./article-seed.json";
import { vivid } from "./game";
import { ground } from "./premiere";

const A = seed as Record<string, any>;
export const TYPES: [string, string][] = [["", "Everything"], ["news", "News"], ["reviews", "Reviews"], ["tech", "Hardware"], ["guides", "Guides"]];
const LABEL: Record<string, string> = { news: "News", reviews: "Review", tech: "Hardware", guides: "Guide" };
const PER = 24;

const tidy = (t: string) => (!t || /[.!?…"”]$/.test(t) ? t : `${t.replace(/\s+\S*$/, "").replace(/[\s,;:–—-]+$/, "")}…`);

function card(x: any, today: string) {
  const score = x.review_score ? Number(x.review_score) : undefined;
  const day = String(x.published_at).slice(0, 10), time = String(x.published_at).slice(11, 16);
  const age = daysBetween(day, today), s = A[x.slug];
  const when = age === 0 ? `Today, ${time}` : age === 1 ? `Yesterday, ${time}` : age < 300 ? shortDate(day) : `${shortDate(day)} ${day.slice(0, 4)}`;
  return {
    id: String(x.id), slug: x.slug as string, title: clean(x.title).replace(/\s*[-–]\s*review$/i, "").replace(/\s*\(FULL GUIDE\)/i, ""), dek: tidy(clean(x.excerpt ?? "")),
    img: (s?.art ?? x.featured_image_url) as string | undefined, label: LABEL[x.section] ?? "News", cat: clean(x.category?.name ?? ""), when, href: `/${x.section === "tech" ? "hardware" : x.section}/${x.slug}`,
    author: clean(x.author?.name ?? ""), avatar: x.author?.avatar as string | undefined, score, tone: score != null ? tone(score) : undefined, word: score != null ? word(score) : undefined,
    difficulty: (s?.difficulty ?? undefined) as string | undefined,
    /* the story's own colour, filled by paint(): amb is the field a hero stands on, field the ground of its card */
    amb: "", field: "",
  };
}
export type Card = ReturnType<typeof card>;

/* Every card stands on a colour taken from its own picture, as on the front page */
async function paint(items: Card[]) {
  await Promise.all(items.map(async (x) => { const v = await vivid(x.img ?? ""); x.amb = v; x.field = ground(v); }));
  return items;
}

export async function getFeed({ type = "", page = 1 }: { type?: string; page?: number }) {
  const today = dayKey(new Date());
  const d = await api(`/feed/latest?limit=${PER}&page=${page}${type ? `&type=${type}` : ""}`, 120);
  const items: Card[] = await paint((d?.data?.items ?? []).map((x: any) => card(x, today)));
  return { items, last: (d?.data?.meta?.last_page ?? 1) as number, total: (d?.data?.meta?.total ?? items.length) as number };
}

export async function getCounts() {
  const r = await Promise.all(TYPES.map(([t]) => api(`/feed/latest?limit=1&page=1${t ? `&type=${t}` : ""}`, 600)));
  return r.map((d) => d?.data?.meta?.total as number | undefined);
}
export { SITE };
