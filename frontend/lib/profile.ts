import { api, STORAGE } from "./api";
import { rankTitle } from "./ranks";

/* A player's profile. Public reads only: anything that needs a sign-in is a clearly marked sample, see app/profile/[username]/owner.ts */
const STORE = STORAGE;
export const asset = (u?: string | null) => !u ? null : /^https?:/.test(u) ? u : STORE + u.replace(/^\//, "");
const q = (u: string) => encodeURIComponent(u);

const LIVE = [["Newcomer", 0, "#808080"], ["Player", 100, "#909090"], ["Rookie", 300, "#a0a0a0"], ["Bronze", 600, "#cd7f32"], ["Silver", 1000, "#c0c0c0"], ["Gold", 2000, "#ffd700"], ["Platinum", 3500, "#e5e4e2"], ["Diamond", 5000, "#b9f2ff"], ["Master", 7500, "#9c27b0"], ["Grandmaster", 10000, "#d500f9"], ["Challenger", 15000, "#ff1744"], ["Elite", 20000, "#ff5252"], ["Veteran", 30000, "#ff6d00"], ["Legend", 45000, "#ff9100"], ["Mythic", 60000, "#ffcc00"], ["Immortal", 80000, "#ffe57f"], ["Ascendant", 100000, "#00e5ff"], ["Radiant", 150000, "#2979ff"], ["Apex", 250000, "#3d5afe"], ["Eternal", 500000, "#651fff"]] as const;
/* Shown with the proposed names (lib/ranks.ts); order and XP are the live ladder's */
export const RANKS = LIVE.map(([n, xp, c]) => [rankTitle(n), xp, c] as const);

/* Levels are anchored to the ranks and spread evenly inside each band, the same arithmetic as LevelService */
const ANCHORS = [[0, 1], [100, 2], [300, 3], [600, 5], [1000, 7], [2000, 11], [3500, 15], [5000, 19], [7500, 24], [10000, 28], [15000, 35], [20000, 41], [30000, 51], [45000, 63], [60000, 74], [80000, 86], [100000, 96], [150000, 119], [250000, 154], [500000, 220]];
export function xpForLevel(level: number) {
  for (let i = 1; i < ANCHORS.length; i++) { const [lx, ll] = ANCHORS[i - 1], [hx, hl] = ANCHORS[i]; if (level <= hl) return Math.ceil(lx + (level - ll) * ((hx - lx) / (hl - ll))); }
  return 500000 + (level - 220) * 3788;
}

export const getProfile = (u: string) => api<any>(`/users/${q(u)}`, 60);
export const getAchievements = async (u: string) => (await api<any>(`/users/${q(u)}/achievements`, 300))?.data ?? null;
export const getJournal = async (u: string) => (await api<any>(`/users/${q(u)}/journal?limit=100`, 300))?.data ?? null;
export const getGoals = async (u: string) => (await api<any>(`/users/${q(u)}/collection-goals`, 300))?.data ?? [];
export async function getShelf(u: string, s: Record<string, string | number> = {}) {
  const r = await api<any>(`/users/${q(u)}/collection?${new URLSearchParams(Object.entries(s).map(([k, v]) => [k, String(v)])).toString()}`, 120);
  return r ? { items: r.data ?? [], total: r.pagination?.total ?? 0, last: r.pagination?.last_page ?? 1 } : { items: [], total: 0, last: 1 };
}
export const getSteam = async (u: string, qs = "") => (await api<any>(`/users/${q(u)}/steam-achievements${qs}`, 300))?.data ?? null;
