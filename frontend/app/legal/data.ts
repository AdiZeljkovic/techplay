import { api } from "@/lib/api";

/* The masthead and the counted figures, from the same /staff the live About page reads. Nothing here is typed in by hand. */
export type Person = { name: string; slug: string; avatar: string | null; tagline: string | null; role: string | null; pieces: number };
export type Figures = { games: number; studios: number; articles: number; answers: number } | null;
export async function getStaff(): Promise<{ team: Person[]; figures: Figures }> {
  const r = await api<any>("/staff", 3600);
  return {
    team: ((r?.team ?? []) as any[]).map((p) => ({ name: String(p.name), slug: String(p.slug), avatar: p.avatar_url ?? null, tagline: p.tagline ?? null, role: p.role ?? null, pieces: Number(p.articles ?? 0) })),
    figures: r?.figures ? { games: Number(r.figures.games), studios: Number(r.figures.studios), articles: Number(r.figures.articles), answers: Number(r.figures.answers) } : null,
  };
}
