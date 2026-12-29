import type { PublicGuideSummary } from "./types";

/* The order somebody who just hit 80 would read them in. Mounts are a shelf of their own. */
const FIRST = ["level-80", "progression", "masteries", "fractals", "goals", "wizards-vault", "achievements", "legendary"];
const rank = (f: string) => { const i = FIRST.indexOf(f); return i < 0 ? FIRST.length : i; };
export const inOrder = (all: PublicGuideSummary[]) => ({ road: all.filter((g) => g.family !== "mounts").sort((a, b) => rank(a.family) - rank(b.family)), mounts: all.filter((g) => g.family === "mounts") });

/* In the menu a guide goes by its subject: "Agony Resistance in Guild Wars 2, and how much you actually need" */
const short = (t: string) => t.replace(/ in Guild Wars 2/, "").split(/[,:]/)[0];

/* On a guide's own page the menu opens to the shelf it stands on */
export function shelf(guides: PublicGuideSummary[], at: { family: string; title: string }) {
  const { road, mounts } = inOrder(guides);
  return { of: "Guides", list: (at.family === "mounts" ? mounts : road).map((g) => [short(g.title), g.path] as const), on: short(at.title) };
}
