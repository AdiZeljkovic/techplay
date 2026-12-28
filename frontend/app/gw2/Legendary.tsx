"use client";
import { useMemo, useState } from "react";
import { useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import refs from "./refs.json";

export type Leg = { id: number; name: string; slug: string | null; type: string; subtype: string | null; icon: string | null; max: number; plannable: "recipe" | "forge" | null; gates: { name: string; needed: number }[] };
export type Source = { label: string; url: string | null; recipes: number; as_of: string | null };
const LABEL: Record<string, string> = { Weapon: "Weapons", Armor: "Armour", Back: "Back items", Trinket: "Trinkets", UpgradeComponent: "Runes and sigils", Relic: "Relics" };
const typeName = (t: string) => LABEL[t] ?? t, ORDER = ["Weapon", "Back", "Trinket", "Armor", "UpgradeComponent", "Relic"];

/* A hall of everything legendary. Lit tiles are what the armory holds, and a tile with no recipe in yet says so rather than being planned halfway. */
export function Legendary({ all, sources }: { all: Leg[]; sources: Source[] }) {
  const { snap } = useAccount(), held = snap.hero?.armory ?? null, crafted = new Set(snap.hero?.crafted ?? []);
  const [type, setType] = useState("all"), [at, setAt] = useState<number | null>(null);
  const groups = useMemo(() => { const m = new Map<string, Leg[]>(); for (const l of all) m.set(l.type, [...(m.get(l.type) ?? []), l]); return [...m].sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b)); }, [all]);
  const plan = all.filter((l) => l.plannable).length, have = held ? all.filter((l) => (held[l.id] ?? 0) > 0).length : null, cur = all.find((l) => l.id === at), forge = all.filter((l) => l.plannable === "forge").length;
  const shown = type === "all" ? groups : groups.filter(([t]) => t === type);
  const gateId = (n: string) => refs.crafts.find((c) => c.name.toLowerCase().replace("mithrilium", "mithrillium") === n.toLowerCase())?.id ?? "";
  return (
    <main id="main" className="tyr">
      <Banner art="legendary" on="Hero" hero="Legendary" title={`${plan} of ${all.length} legendaries can be planned now`} line="Most legendaries end in the Mystic Forge, and the game's API does not publish forge recipes. So every one used here carries its source, and a legendary without one says so." />
      <div className="wrap tyr__next">
        <SampleNote />
        <ul className="tyr__facts"><li><b>{plan} / {all.length}</b><span>can be planned</span></li><li><b>{have ?? "Not read"}</b><span>{have === null ? "armory needs the unlocks permission" : "already in your armory"}</span></li><li><b>{forge}</b><span>Mystic Forge recipes with a source</span></li></ul>
        <ul className="tyr__regs tyr__rg2">{[["all", `All ${all.length}`] as const, ...groups.map(([t, l]) => [t, `${typeName(t)} ${l.length}`] as const)].map(([k, l]) => <li key={k}><button type="button" aria-pressed={type === k} onClick={() => setType(k)}>{l}</button></li>)}</ul>
        <div className="tyr__hall">
          <div>
            {shown.map(([t, list]) => (
              <section key={t} aria-label={typeName(t)}>
                <h2 className="tyr__h3">{typeName(t)} <small>{list.filter((i) => i.plannable).length} of {list.length} plannable</small></h2>
                <ul className="tyr__lg">{list.map((l) => <li key={l.id} className={`${(held?.[l.id] ?? 0) > 0 ? "is-held" : ""}${l.plannable ? "" : " is-dim"}`}><button type="button" aria-pressed={at === l.id} aria-label={`${l.name}${(held?.[l.id] ?? 0) > 0 ? ", in your armory" : ""}`} title={l.name} onClick={() => setAt(l.id)}>{l.icon ? <img src={l.icon} alt="" width={56} height={56} loading="lazy" /> : <span />}</button></li>)}</ul>
              </section>
            ))}
          </div>
          <div className="tyr__lp">
            {!cur ? <section className="tyr__sec"><h2>Pick a legendary</h2><p>Pick one to see which time-gated crafts its plan needs, and whether today's is used.</p></section> : (
              <section className="tyr__sec" aria-live="polite">
                {cur.icon && <img className="tyr__lpi" src={cur.icon} alt="" width={96} height={96} />}
                <h2>{cur.name}</h2>
                <p className="tyr__sub">{cur.subtype ?? typeName(cur.type)}</p>
                <p>{cur.plannable === "forge" ? "Mystic Forge recipe, sourced" : cur.plannable === "recipe" ? "Crafting recipe from the game" : "Recipe not in yet"}</p>
                {held && <p>In your armory: {held[cur.id] ?? 0} of {cur.max}</p>}
                {cur.plannable && (cur.gates.length ? <><h3>Time-gated, one craft a day</h3><ul className="tyr__ex">{cur.gates.map((g) => <li key={g.name}><b>{g.name}</b><small>{g.needed} needed{snap.hero?.crafted ? (crafted.has(gateId(g.name)) ? ", done today" : ", craft today") : ""}</small></li>)}</ul></> : <p>Nothing in this plan is time-gated.</p>)}
                <p className="tyr__lk">{cur.plannable && cur.slug && <a href={`/gw2/database/crafting/${cur.id}-${cur.slug}`}>Open the full plan</a>}<a href={`https://wiki.guildwars2.com/index.php?title=Special%3ASearch&search=${encodeURIComponent(cur.name)}&go=Go`} target="_blank" rel="noopener noreferrer">Read on the wiki</a></p>
              </section>
            )}
            {sources.length > 0 && <section className="tyr__sec tyr__gap"><h2>Where the recipes come from</h2><p className="tyr__sub">The game does not publish Mystic Forge recipes</p><ul className="tyr__ex">{sources.map((s) => <li key={s.label}><small>{s.recipes} forge recipes from {s.url ? <a href={s.url} target="_blank" rel="nofollow noopener noreferrer">{s.label}</a> : s.label}{s.as_of ? `, as of ${new Date(s.as_of).toLocaleDateString("en-GB")}` : ""}.</small></li>)}</ul></section>}
          </div>
        </div>
      </div>
    </main>
  );
}
