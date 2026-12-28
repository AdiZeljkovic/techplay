import { NextResponse } from "next/server";
import { getRecipe } from "@/lib/gw2";

/* Merges the recipes of the armour pieces still to craft. Public reads, cached. Raw materials are added once across every piece. */
const CRAFT = new Set(["Charged Quartz Crystal", "Glob of Elder Spirit Residue", "Lump of Mithrillium", "Spool of Silk Weaving Thread", "Spool of Thick Elonian Cord"]);

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map(Number).filter((n) => n > 0).slice(0, 6);
  if (!ids.length) return NextResponse.json({ error: "ids" }, { status: 400 });
  const got = await Promise.all(ids.map((id) => getRecipe(id)));
  const mats = new Map<string, any>(), gates = new Map<string, number>(); let rating = 0;
  const walk = (n: any) => { if (CRAFT.has(n?.name)) gates.set(n.name, (gates.get(n.name) ?? 0) + (n.needed ?? 1)); for (const k of n?.children ?? []) walk(k); };
  for (const r of got) {
    if (!r) continue;
    rating = Math.max(rating, r.requires?.min_rating ?? 0); walk(r.tree);
    const per = r.prices?.materials?.per_item ?? {};
    for (const m of r.materials ?? []) {
      const k = `${m.item_id}-${m.currency_id}`, p = per[m.item_id] ?? {}, cur = mats.get(k);
      if (cur) cur.needed += m.needed;
      else mats.set(k, { item_id: m.item_id, currency_id: m.currency_id, name: m.name, icon: m.icon, rarity: m.rarity, needed: m.needed, sell: p.sell_unit ?? null, buy: p.buy_unit ?? null });
    }
  }
  return NextResponse.json({ materials: [...mats.values()].sort((a, b) => b.needed - a.needed), rating: rating || 500, gates: [...gates].map(([name, needed]) => ({ name, needed })) });
}
