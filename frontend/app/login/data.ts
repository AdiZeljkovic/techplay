import { api } from "@/lib/api";

export type Mode = "login" | "register" | "forgot" | "reset" | "verify";

/* The wall behind the form: covers of the most popular games on TechPlay, the same list /games opens with */
async function covers() {
  const pages = await Promise.all([1, 2].map((p) => api(`/games?ordering=-popularity&page=${p}&page_size=40`, 3600).catch(() => null)));
  const seen = new Set<string>();
  return pages.flatMap((d) => (d?.results ?? []) as { cover_url?: string | null }[]).map((g) => g.cover_url ?? "").filter((u) => u && !seen.has(u) && !!seen.add(u));
}

export async function gateProps(mode: Mode, q: Record<string, string | undefined>) {
  const [s, wall] = await Promise.all([api<{ data?: { members?: number } }>("/community", 3600), covers()]);
  return {
    mode, q: Object.fromEntries(Object.entries(q).filter(([, v]) => typeof v === "string")) as Record<string, string>,
    members: s?.data?.members ?? 0,
    wall,
  };
}
