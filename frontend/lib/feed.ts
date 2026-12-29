import { api, SITE } from "./api";
import { clean, dayKey, daysBetween, shortDate } from "./format";
import { tone, word } from "./article";
import { look, vivid } from "./game";

export const TYPES: [string, string][] = [["", "Everything"], ["news", "News"], ["reviews", "Reviews"], ["tech", "Hardware"], ["guides", "Guides"]];
const LABEL: Record<string, string> = { news: "News", reviews: "Review", tech: "Hardware", guides: "Guide" };
const PER = 24;

const tidy = (t: string) => (!t || /[.!?…"”]$/.test(t) ? t : `${t.replace(/\s+\S*$/, "").replace(/[\s,;:–—-]+$/, "")}…`);

function card(x: any, today: string) {
  const score = x.review_score ? Number(x.review_score) : undefined;
  /* the feed writes UTC without saying so ("2026-12-28 00:27:13"); the site's clock is Sarajevo's */
  const raw = String(x.published_at), d = new Date(/[Z+]/.test(raw) ? raw : `${raw.replace(" ", "T")}Z`), day = dayKey(d);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Sarajevo" }).format(d), age = daysBetween(day, today);
  const when = age === 0 ? `Today, ${time}` : age === 1 ? `Yesterday, ${time}` : age < 300 ? shortDate(day) : `${shortDate(day)} ${day.slice(0, 4)}`;
  return {
    id: String(x.id), slug: x.slug as string, title: clean(x.title).replace(/\s*[-–]\s*review$/i, "").replace(/\s*\(FULL GUIDE\)/i, ""), dek: tidy(clean(x.excerpt ?? "")),
    img: (x.featured_image_url ?? undefined) as string | undefined, label: LABEL[x.section] ?? "News", cat: clean(x.category?.name ?? ""), when, href: `/${x.section === "tech" ? "hardware" : x.section}/${x.slug}`,
    author: clean(x.author?.name ?? ""), avatar: x.author?.avatar as string | undefined, score, tone: score != null ? tone(score) : undefined, word: score != null ? word(score) : undefined,
    /* the story's own colour, filled by paint(): the field a hero stands on */
    amb: "", tall: undefined as string | undefined,
  };
}
export type Card = ReturnType<typeof card>;

/* The five stories of the hero stand on a colour taken from their own pictures, and a phone cuts those to a poster (tall); the cards need none */
async function paint(items: Card[]) {
  await Promise.all(items.filter((x) => x.img).slice(0, 5).map(async (x) => { [x.amb, x.tall] = await Promise.all([vivid(x.img ?? ""), look(x.img ?? "", 180, 220)]); }));
  return items;
}

export async function getFeed({ type = "", page = 1 }: { type?: string; page?: number }) {
  const today = dayKey(new Date());
  const d = await api(`/feed/latest?limit=${PER}&page=${page}${type ? `&type=${type}` : ""}`, 120);
  const cards: Card[] = (d?.data?.items ?? []).map((x: any) => card(x, today)), items = page === 1 ? await paint(cards) : cards;
  return { items, last: (d?.data?.meta?.last_page ?? 1) as number, total: (d?.data?.meta?.total ?? items.length) as number };
}

export async function getCounts() {
  const r = await Promise.all(TYPES.map(([t]) => api(`/feed/latest?limit=1&page=1${t ? `&type=${t}` : ""}`, 600)));
  return r.map((d) => d?.data?.meta?.total as number | undefined);
}
export { SITE };
