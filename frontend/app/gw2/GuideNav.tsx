import { SideNav } from "./Frame";
import type { PublicGuideSummary } from "./types";

/* The order somebody who just hit 80 would read them in. Mounts are a shelf of their own. */
const FIRST = ["level-80", "progression", "masteries", "fractals", "goals", "wizards-vault", "achievements", "legendary"];
const rank = (f: string) => { const i = FIRST.indexOf(f); return i < 0 ? FIRST.length : i; };
export const inOrder = (all: PublicGuideSummary[]) => ({ road: all.filter((g) => g.family !== "mounts").sort((a, b) => rank(a.family) - rank(b.family)), mounts: all.filter((g) => g.family === "mounts") });

/* In the menu a guide goes by its subject: "Agony Resistance in Guild Wars 2, and how much you actually need" */
const short = (t: string) => t.replace(/ in Guild Wars 2/, "").split(/[,:]/)[0];

export function GuideNav({ guides, on = "" }: { guides: PublicGuideSummary[]; on?: string }) {
  const { road, mounts } = inOrder(guides), list = (l: PublicGuideSummary[]) => l.map((g) => [short(g.title), g.path] as const);
  return <>{road.length > 0 && <SideNav label="Guides" list={list(road)} on={short(on)} />}{mounts.length > 0 && <SideNav label="Mounts" list={list(mounts)} on={short(on)} />}</>;
}
