import type { Gw2SetItem } from "./types";

/* What the Hero pages share. A null means "not read", never "none". */
export const ARMOUR = ["Helm", "Shoulders", "Coat", "Gloves", "Leggings", "Boots"];
export const TRINKETS = ["Backpack", "Accessory1", "Accessory2", "Amulet", "Ring1", "Ring2"];
export const CORE = [...ARMOUR, ...TRINKETS];
const LABEL: Record<string, string> = { Ring1: "First ring", Ring2: "Second ring", Accessory1: "First accessory", Accessory2: "Second accessory", Backpack: "Back item" };
export const slotName = (s: string) => LABEL[s] ?? s;
export const isAsc = (i: { rarity?: string } | Gw2SetItem | null | undefined) => i?.rarity === "Ascended" || i?.rarity === "Legendary";

export const nf = (n: number) => n.toLocaleString("en-GB");
export const coin = (c: number) => { const g = Math.floor(c / 10000), s = Math.floor(c % 10000 / 100), k = c % 100; return [g ? `${g.toLocaleString("en-GB")}g` : "", s ? `${s}s` : "", !g && k ? `${k}c` : ""].filter(Boolean).join(" ") || "0c"; };
export const tierOf = (level: number | null) => level ? Math.min(4, Math.floor((level - 1) / 25) + 1) : null;

/* The database's own columns carry no time zone, so what comes from them is shown as a day and no closer */
export const day = (at: string | null | undefined) => { const d = at ? new Date(at.slice(0, 10)) : null; return d && !isNaN(+d) ? d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : null; };

/* When the game last reset: everything daily at 00:00 UTC, raids on Monday at 07:30 UTC. A count read before that is about the day or week before. */
export function resetSince(read: string, now = new Date()) {
  const at = new Date(read), d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const w = new Date(d); w.setUTCDate(w.getUTCDate() - ((w.getUTCDay() + 6) % 7)); w.setUTCHours(7, 30); if (w > now) w.setUTCDate(w.getUTCDate() - 7);
  return { daily: at < d, weekly: at < w };
}
export const until = (t: Date, now = new Date()) => { const m = Math.max(0, Math.round((t.getTime() - now.getTime()) / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} min` : `${m} min`; };
export const ago = (t: string, now = Date.now()) => { const m = Math.max(0, Math.round((now - new Date(t).getTime()) / 60000)); return m < 2 ? "just now" : m < 60 ? `${m} minutes ago` : m < 120 ? "an hour ago" : m < 1440 ? `${Math.floor(m / 60)} hours ago` : m < 2880 ? "yesterday" : `${Math.floor(m / 1440)} days ago`; };