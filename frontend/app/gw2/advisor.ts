import type { Confidence, Effort, Gw2Reward } from "./types";

/* How the advisor's answers are worded. The advice itself is worked out on the server, from what it read of the account. */
export const CONFIDENCE: Record<Confidence, string> = { confirmed: "Confirmed", high: "Very likely", medium: "Worth doing", needs_confirmation: "Worth a look" };
export const EFFORT: Record<NonNullable<Effort>, string> = { quick: "A few minutes", session: "An evening", long: "A project, weeks not hours" };
export const AVOID = [["vault", "Wizard's Vault"], ["achievements", "Achievements"], ["masteries", "Masteries"], ["gear", "Gear"], ["fractals", "Fractals"]] as const;
export const TIMES = [[30, "30 minutes"], [60, "1 hour"], [120, "2 hours"], [null, "Long session"]] as const;
export const DEFAULT_MINUTES = 60;

/* One spot of a route: where it is and the waypoint next to it */
export type Stop = { id: number; at: [number, number]; wp: string | null; code: string | null; far: number | null; map: string };

export const REWARD: Record<string, { one: (r: Gw2Reward) => string; total: string }> = {
  acclaim: { one: (r) => `+${r.amount} acclaim`, total: "Astral Acclaim" },
  ap: { one: (r) => `+${r.amount} AP`, total: "Achievement points" },
  mastery_point: { one: (r) => `+${r.amount} mastery ${r.amount === 1 ? "point" : "points"}`, total: "Mastery points" },
  mastery_tier: { one: (r) => r.name ?? "Mastery tier", total: "Mastery tiers" },
  ascended: { one: (r) => `Ascended ${r.name ?? "slot"}`, total: "Ascended slots" },
  mount: { one: (r) => r.name ?? "Mount", total: "Mounts" },
};

/* Walk the nearest open spot next, so the route is one you would actually walk */
export function walk(points: Stop[]) {
  const left = [...points], out: Stop[] = [];
  let at = left.reduce((a, b) => (b.far ?? 1e9) < (a.far ?? 1e9) ? b : a, left[0]);
  while (left.length) { left.splice(left.indexOf(at), 1); out.push(at); const from = at; if (left.length) at = left.reduce((a, b) => Math.hypot(b.at[0] - from.at[0], b.at[1] - from.at[1]) < Math.hypot(a.at[0] - from.at[0], a.at[1] - from.at[1]) ? b : a, left[0]); }
  return out;
}