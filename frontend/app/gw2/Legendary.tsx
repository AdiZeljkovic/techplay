"use client";
import { useMemo, useState } from "react";
import { Gate, Notice, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { Banner } from "./Frame";
import { day, nf } from "./hero";
import type { Gw2Legendaries } from "./types";

type Leg = Gw2Legendaries["legendaries"][number];
const LABEL: Record<string, string> = { Weapon: "Weapons", Armor: "Armour", Back: "Back items", Trinket: "Trinkets", UpgradeComponent: "Runes and sigils", Relic: "Relics" };
const typeName = (t: string) => LABEL[t] ?? t, ORDER = ["Weapon", "Back", "Trinket", "Armor", "UpgradeComponent", "Relic"], rank = (t: string) => { const i = ORDER.indexOf(t); return i < 0 ? ORDER.length : i; };
const title = (l: Leg) => l.name ?? `Item ${l.item_id}`;

/* A hall of everything legendary. Lit tiles are what the armory holds, and a tile with no recipe in yet says so rather than being planned halfway. */
export function Legendary() {
  const q = useGw2<Gw2Legendaries>("/gw2/legendary"), d = q.data;
  const [type, setType] = useState("all"), [at, setAt] = useState<number | null>(null);
  const all = useMemo(() => d?.legendaries ?? [], [d]), groups = useMemo(() => { const m = new Map<string, Leg[]>(); for (const l of all) { const t = l.type ?? "Other"; m.set(t, [...(m.get(t) ?? []), l]); } return [...m].sort(([a], [b]) => rank(a) - rank(b)); }, [all]);
  const cur = all.find((l) => l.item_id === at), one = useGw2<Gw2Legendaries>(cur?.plannable ? `/gw2/legendary?item_id=${cur.item_id}` : null), gates = one.data?.today;
  const plan = all.filter((l) => l.plannable).length, have = d?.armory_known ? all.filter((l) => (l.held ?? 0) > 0).length : null, shown = type === "all" ? groups : groups.filter(([t]) => t === type);
  return (
    <main id="main" className="tyr">
      <Banner art="legendary" on="Hero" hero="Legendary" title={d && all.length ? `${plan} of ${all.length} legendaries can be planned now` : "Every legendary, and what it takes"} line="Most legendaries end in the Mystic Forge, and the game's API does not publish forge recipes. So every one used here carries its source, and a legendary without one says so." />
      {d && <TopAd />}
      <div className="wrap tyr__next">
        {!d ? <Gate q={q} what="Every legendary in the game, the ones your armory holds, and a plan against your own materials for each one we have a recipe for." /> : <>
          <Notice />
          <ul className="tyr__facts"><li><b>{plan} / {all.length}</b><span>can be planned</span></li><li><b>{have ?? "Not read"}</b><span>{have === null ? "armory needs the unlocks permission" : "already in your armory"}</span></li><li><b>{nf(d.forge_recipes_checked)}</b><span>Mystic Forge recipes with a source</span></li></ul>
          <ul className="tyr__regs tyr__rg2">{[["all", `All ${all.length}`] as const, ...groups.map(([t, l]) => [t, `${typeName(t)} ${l.length}`] as const)].map(([k, l]) => <li key={k}><button type="button" aria-pressed={type === k} onClick={() => setType(k)}>{l}</button></li>)}</ul>
          <div className="tyr__hall">
            <div>
              {shown.map(([t, list]) => (
                <section key={t} aria-label={typeName(t)}>
                  <h2 className="tyr__h3">{typeName(t)} <small>{list.filter((i) => i.plannable).length} of {list.length} plannable</small></h2>
                  <ul className="tyr__lg">{list.map((l) => { const mine = (l.held ?? 0) > 0; return <li key={l.item_id} className={`${mine ? "is-held" : ""}${l.plannable ? "" : " is-dim"}`}><button type="button" aria-pressed={at === l.item_id} aria-label={`${title(l)}${mine ? ", in your armory" : ""}`} title={title(l)} onClick={() => setAt(l.item_id)}>{l.icon ? <img src={l.icon} alt="" width={56} height={56} loading="lazy" /> : <span />}</button></li>; })}</ul>
                </section>
              ))}
            </div>
            <div className="tyr__lp">
              {!cur ? <section className="tyr__sec"><h2>Pick a legendary</h2><p>Pick one to see which time-gated crafts its plan needs, and whether today's is used.</p></section> : (
                <section className="tyr__sec" aria-live="polite">
                  {cur.icon && <img className="tyr__lpi" src={cur.icon} alt="" width={96} height={96} />}
                  <h2>{title(cur)}</h2>
                  <p className="tyr__sub">{cur.subtype ?? typeName(cur.type ?? "Other")}</p>
                  <p>{cur.plannable === "forge" ? "Mystic Forge recipe, sourced" : cur.plannable === "recipe" ? "Crafting recipe from the game" : "Recipe not in yet"}</p>
                  {cur.held !== null && <p>In your armory: {cur.held} of {cur.max_count}</p>}
                  {cur.plannable && (one.error ? <p role="alert">{one.error.message} <button type="button" className="tyr__txt" onClick={() => void one.reload()}>Try again</button></p> : !one.data ? <p role="status">Reading its plan</p> : gates?.length ? <><h3>Time-gated, one craft a day</h3><ul className="tyr__ex">{gates.map((g) => <li key={g.id}><b>{g.name ?? "Unnamed craft"}</b><small>{nf(g.missing)} still needed{g.crafted_today === null ? "" : g.crafted_today ? ", done today" : ", craft today"}</small></li>)}</ul></> : <p>Nothing left in this plan is time-gated.</p>)}
                  <p className="tyr__lk">{cur.plannable && <a href={`/gw2/planner?item=${cur.item_id}`}>Open the full plan</a>}{cur.wiki && <a href={cur.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</p>
                </section>
              )}
              {!!d.forge_sources?.length && <section className="tyr__sec tyr__gap"><h2>Where the recipes come from</h2><p className="tyr__sub">The game does not publish Mystic Forge recipes</p><ul className="tyr__ex">{d.forge_sources.map((s, i) => <li key={s.url ?? i}><small>{nf(s.recipes)} forge recipes from {s.url ? <a href={s.url} target="_blank" rel="nofollow noopener noreferrer">{s.label ?? "this source"}</a> : s.label}{day(s.as_of) ? `, as of ${day(s.as_of)}` : ""}.{s.note ? ` ${s.note}` : ""}</small></li>)}</ul></section>}
              <RailAd />
            </div>
          </div>
        </>}
      </div>
    </main>
  );
}