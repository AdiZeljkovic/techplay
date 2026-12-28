/* Rarity is the game's own rating told in the language of loot. Nothing is invented: 9 and up is Legendary, 8 Epic, 7 Rare.
   A plain module, so server pages (the game page) and client parts (the database) read the same tiers. */
export const TIERS = [[9, "legendary", "Legendary", "#F5B83D"], [8, "epic", "Epic", "#B87CFF"], [7, "rare", "Rare", "#58A6FF"]] as const;
export type Tier = (typeof TIERS)[number];
export function tierOf(r?: string | number | null): Tier | null {
  const n = Number(r);
  return r == null || r === "" || !isFinite(n) ? null : TIERS.find(([min]) => n >= min) ?? null;
}
