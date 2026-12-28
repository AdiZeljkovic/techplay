import { api } from "@/lib/api";

/* The live help centre (help.techplay.gg), read through the same API it is built on. Every answer, topic and date here is the live one. */
export type Card = { title: string; slug: string; excerpt: string; topic: string };
export type Topic = { name: string; slug: string; short: string; text: string; answers: Card[] };
export type Answer = Card & { html: string; reviewed: string | null; related: Card[] };

/* The tab names. The topic's own name, cut at its first "&" or comma; one is too long for a tab and gets its plain short form */
const SHORT: Record<string, string> = { "connected-accounts": "Connections" };
const short = (slug: string, name: string) => SHORT[slug] ?? name.split(/ & |, /)[0].replace(/^Your /, "").replace(/^./, (c) => c.toUpperCase());

const card = (a: any, topic?: string): Card => ({ title: String(a.title ?? ""), slug: String(a.slug ?? ""), excerpt: String(a.excerpt ?? ""), topic: String(a.topic_slug ?? topic ?? String(a.url ?? "").split("/")[1] ?? "") });

export async function getHelp() {
  const r = await api<any>("/help", 600);
  const topics: Topic[] = ((r?.data?.topics ?? []) as any[]).map((t) => ({ name: String(t.name), slug: String(t.slug), short: short(String(t.slug), String(t.name)), text: String(t.description ?? ""), answers: ((t.articles ?? []) as any[]).map((a) => card(a, t.slug)) }));
  const popular = ((r?.data?.popular ?? []) as any[]).map((a) => card(a));
  return { topics, popular };
}

/* "Last reviewed", in Sarajevo time like the live page, worked out here on the server so the browser never formats a date */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function reviewed(v: unknown): string | null {
  const d = new Date(String(v ?? ""));
  if (!v || Number.isNaN(d.getTime())) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Sarajevo" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${Number(p.day)} ${MONTHS[Number(p.month) - 1]} ${p.year}`;
}

/* The answers link to each other with help-host paths (/topic/answer). Inside the prototype those live under /help. */
const local = (html: string) => html.replace(/href="https?:\/\/help\.techplay\.gg\//g, 'href="/').replace(/href="\/(?!\/)/g, 'href="/help/').replace(/href="\/help\/help\//g, 'href="/help/');

export async function getAnswer(slug: string): Promise<Answer | null> {
  const r = await api<any>(`/help/answers/${encodeURIComponent(slug)}`, 600);
  const a = r?.data?.article;
  if (!a) return null;
  const topic = String(r.data.topic?.slug ?? "");
  return { ...card(a, topic), topic, html: local(String(a.content ?? "")), reviewed: reviewed(a.updated_at ?? a.published_at), related: ((r.data.related ?? []) as any[]).map((x) => card(x)) };
}

/* Search, as the live results page asks it: two letters or more. Null means the API did not answer, which is said as such. */
export async function searchHelp(q: string): Promise<Card[] | null> {
  const t = q.trim().slice(0, 100);
  if (t.length < 2) return [];
  const r = await api<any>(`/help/search?q=${encodeURIComponent(t)}`, 300);
  return r?.data ? ((r.data.results ?? []) as any[]).map((x) => card(x)) : null;
}
