"use client";
import { useMemo, useState } from "react";
import type { Craftable } from "@/lib/gw2";
import { RARITY } from "./rarity";

const PAGE = 60;

/* Instant search over every reviewed item */
export function Recipes({ items }: { items: Craftable[] }) {
  const [q, setQ] = useState(""), [rarity, setRarity] = useState("All"), [type, setType] = useState("All"), [n, setN] = useState(PAGE);
  const rarities = useMemo(() => ["All", ...Object.keys(RARITY).filter((r) => items.some((i) => i.rarity === r))], [items]);
  const types = useMemo(() => ["All", ...[...new Set(items.flatMap((i) => i.type ? [i.type] : []))].sort()], [items]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter((i) => (rarity === "All" || i.rarity === rarity) && (type === "All" || i.type === type) && (!t || i.name.toLowerCase().includes(t))).sort((a, b) => Number(/^\W/.test(a.name)) - Number(/^\W/.test(b.name)) || a.name.localeCompare(b.name));
  }, [items, q, rarity, type]);
  return (
    <section className="pl" aria-label="Recipes">
      <div className="flds">
        <label className="fld"><span>Find a recipe</span><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setN(PAGE); }} placeholder="Zojja's Claymore, Mithril Ingot, Vision Crystal" /></label>
        <label className="fld"><span>Rarity</span><select value={rarity} onChange={(e) => { setRarity(e.target.value); setN(PAGE); }}>{rarities.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className="fld"><span>Kind</span><select value={type} onChange={(e) => { setType(e.target.value); setN(PAGE); }}>{types.map((r) => <option key={r} value={r}>{r.replace(/([a-z])([A-Z])/g, "$1 $2")}</option>)}</select></label>
      </div>
      <p className="tyr__fine" role="status">{shown.length.toLocaleString("en-GB")} of {items.length.toLocaleString("en-GB")} reviewed items</p>
      {shown.length === 0 ? <p>No item has that name. Try part of it.</p> : (
        <ul className="items">{shown.slice(0, n).map((i) => <li key={i.id}><a href={`/gw2/database/crafting/${i.id}-${i.slug}`}>{i.icon ? <img src={i.icon} alt="" width={44} height={44} loading="lazy" /> : <span />}<span><b style={{ color: RARITY[i.rarity ?? ""] }}>{i.name}</b><small>{i.rarity} {i.type?.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}</small></span></a></li>)}</ul>
      )}
      {n < shown.length && <button type="button" className="tyr__sk" onClick={() => setN(n + PAGE)}>Show {Math.min(PAGE, shown.length - n)} more</button>}
    </section>
  );
}
