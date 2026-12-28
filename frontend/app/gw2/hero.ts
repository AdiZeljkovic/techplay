/* What the Hero pages read. The same shape comes from the sample account and from a player's own key, so a page never has to know which. A null means "not read", never "none". */
export type Item = { id: number; name: string; icon: string | null; rarity: string };
export type Crafter = { discipline: string; rating: number; active: boolean };
export type Char = { name: string; profession: string | null; race: string | null; level: number; gear: Record<string, Item | null>; weapons: number[]; agony: number; crafting: Crafter[] };
export type Row = { id: number; name: string; icon: string | null; price?: number; count?: number; quantity?: number };
export type Hero = {
  chars: Char[]; fractal: number | null; dailyAp: number | null; monthlyAp: number | null; wvw: number | null; access: string[] | null;
  raids: string[] | null; bosses: string[] | null; dungeons: string[] | null; crafted: string[] | null; chests: string[] | null;
  wallet: Record<string, number> | null; stock: Record<string, number> | null; armory: Record<string, number> | null; seen: number[] | null;
  collections: Record<"skins" | "minis" | "outfits" | "titles", number[]> | null; cheapest: Record<"skins" | "minis" | "outfits", Row[]> | null;
  tp: { coins: number; waiting: Row[]; buys: Row[]; sells: Row[] } | null; history: { name: string; date: string }[] | null; weeks: number[][] | null; titles?: number[] | null;
};

export const ARMOUR = ["Helm", "Shoulders", "Coat", "Gloves", "Leggings", "Boots"];
export const TRINKETS = ["Backpack", "Accessory1", "Accessory2", "Amulet", "Ring1", "Ring2"];
export const CORE = [...ARMOUR, ...TRINKETS];
export const LABEL: Record<string, string> = { Ring1: "First ring", Ring2: "Second ring", Accessory1: "First accessory", Accessory2: "Second accessory", Backpack: "Back item" };
export const slotName = (s: string) => LABEL[s] ?? s;
export const isAsc = (i: Item | null | undefined) => i?.rarity === "Ascended" || i?.rarity === "Legendary";
export const ascended = (c: Char) => CORE.filter((s) => isAsc(c.gear[s])).length;
export const WEIGHT: Record<string, string> = { Guardian: "Heavy", Warrior: "Heavy", Revenant: "Heavy", Ranger: "Medium", Thief: "Medium", Engineer: "Medium", Elementalist: "Light", Mesmer: "Light", Necromancer: "Light" };
export const DISCIPLINE: Record<string, string> = { Heavy: "Armorsmith", Medium: "Leatherworker", Light: "Tailor" };

/* Our guess at a main, by level then gear, until the player says otherwise */
export const rank = (chars: Char[]) => [...chars].sort((a, b) => b.level - a.level || ascended(b) - ascended(a));

export const gearFor = (c: Char | undefined, fractal: number | null, disciplines = c?.crafting.filter((x) => x.active).length ?? 0) => c ? {
  character: c.name, ascended: ascended(c), total: CORE.length, below: CORE.flatMap((s) => { const i = c.gear[s]; return i && !isAsc(i) ? [{ slot: slotName(s), rarity: i.rarity }] : []; }),
  empty: CORE.filter((s) => !c.gear[s]).map(slotName), agony: c.agony, fractal: fractal ?? 0, disciplines,
} : null;

export const coin = (c: number) => { const g = Math.floor(c / 10000), s = Math.floor(c % 10000 / 100), k = c % 100; return [g ? `${g.toLocaleString("en-GB")}g` : "", s ? `${s}s` : "", !g && k ? `${k}c` : ""].filter(Boolean).join(" ") || "0c"; };
export const tierOf = (level: number | null) => level ? Math.min(4, Math.floor((level - 1) / 25) + 1) : null;

/* The game's resets: everything daily at 00:00 UTC, raids on Monday at 07:30 UTC */
export function nextResets(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const w = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 7, 30));
  w.setUTCDate(w.getUTCDate() + ((8 - w.getUTCDay()) % 7));
  if (w <= now) w.setUTCDate(w.getUTCDate() + 7);
  return { daily: d, weekly: w };
}
export const until = (t: Date, now = new Date()) => { const m = Math.max(0, Math.round((t.getTime() - now.getTime()) / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} min` : `${m} min`; };

export type AchRow = { id: number; current?: number; max?: number; done: boolean; repeated?: number };
export type AchFile = { groups: { id: string; name: string; description: string; retired: boolean; icon: string | null; cats: { id: number; name: string; icon: string | null; ids: number[] }[] }[]; tiers: Record<string, (number[] | number)[]>; hidden: number[]; titles: { id: number; name: string; ach: number; achName: string }[] };
