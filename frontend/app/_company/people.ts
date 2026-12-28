import { api } from "@/lib/api";
import { getStaff, type Figures, type Person } from "../legal/data";

/* The masthead for the company pages: the live /staff list, editors-in-chief first, then by how much each has published.
   /staff names writers the author endpoint does not know (BACKEND-TODO 15), so each name links only where its page exists. */
export type Writer = Person & { page: boolean };
export const CHIEF = "Editor-in-Chief";

export async function getWriters(): Promise<{ people: Writer[]; figures: Figures }> {
  const { team, figures } = await getStaff();
  const order = [...team.filter((p) => p.role === CHIEF), ...team.filter((p) => p.role !== CHIEF).sort((a, b) => b.pieces - a.pieces)];
  const pages = await Promise.all(order.map((p) => api<any>(`/authors/${encodeURIComponent(p.slug)}`, 3600).then((r) => !!r?.author, () => false)));
  return { people: order.map((p, i) => ({ ...p, page: pages[i] })), figures };
}
