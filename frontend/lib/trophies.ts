/* Achievement art drawn for the redesign: scripts/trophies/make.mjs writes one square tile per achievement
   to public/trophies/<slug>.svg, where <slug> is the file name production uses in icon_path.
   The grade is read from the real points, so nothing here is stored anywhere new. */
import DRAWN from "../public/trophies/drawn.json";

export type Grade = "bronze" | "silver" | "gold" | "platinum";
export const grade = (points: number): Grade => points <= 75 ? "bronze" : points <= 250 ? "silver" : points <= 500 ? "gold" : "platinum";
/* achievements/game-hunter.png?v=1 -> game-hunter */
export const trophySlug = (icon?: string | null) => icon?.split("?")[0].split("/").pop()?.replace(/\.\w+$/, "") ?? "";
const SET = new Set(DRAWN as string[]);
/* The new tile for an achievement, or null when it has none yet (one added on the server after the set was drawn keeps its own picture) */
export const trophyArt = (icon?: string | null) => { const s = trophySlug(icon); return s && SET.has(s) ? `/trophies/${s}.svg` : null; };
