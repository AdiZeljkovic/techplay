import { api } from "@/lib/api";
import { getStaff, type Figures, type Person } from "../legal/data";
import { LEADS } from "./copy";

/* The masthead for the company pages: the live /staff list, the two who lead first, then by how much each has published.
   /staff names writers the author endpoint does not know (BACKEND-TODO 15), so each name links only where its page exists. */
export type Writer = Person & { page: boolean };
/* the leads in the order of LEADS, everyone else by output */
export const masthead = <T extends Person>(team: T[]) => [...LEADS.flatMap((r) => team.filter((p) => p.role === r)), ...team.filter((p) => !p.role || !LEADS.includes(p.role)).sort((a, b) => b.pieces - a.pieces)];

export async function getWriters(): Promise<{ people: Writer[]; figures: Figures }> {
  const { team, figures } = await getStaff();
  const order = masthead(team);
  const pages = await Promise.all(order.map((p) => api<any>(`/authors/${encodeURIComponent(p.slug)}`, 3600).then((r) => !!r?.author, () => false)));
  return { people: order.map((p, i) => ({ ...p, page: pages[i] })), figures };
}
