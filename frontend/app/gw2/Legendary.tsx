"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Gate, Notice, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Facts } from "./Bits";
import { Page } from "./Frame";
import { day, nf } from "./hero";
import type { Gw2Legendaries } from "./types";

type Leg = Gw2Legendaries["legendaries"][number];
const LABEL: Record<string, string> = { Weapon: "Weapons", Armor: "Armour", Back: "Back items", Trinket: "Trinkets", UpgradeComponent: "Runes and sigils", Relic: "Relics" };
const typeName = (t: string) => LABEL[t] ?? t, ORDER = ["Weapon", "Back", "Trinket", "Armor", "UpgradeComponent", "Relic"], rank = (t: string) => { const i = ORDER.indexOf(t); return i < 0 ? ORDER.length : i; };
const title = (l: Leg) => l.name ?? `Item ${l.item_id}`;

/* A hall of everything legendary. Lit tiles are what the armory holds, and a tile with no recipe in yet says so rather than being planned halfway. */
export function Legendary() {
  const q = useGw2<Gw2Legendaries>("/gw2/legendary"), d = q.data;
  const [type, setType] = useState("all"), [at, setAt] = useState<number | null>(null), box = useRef<HTMLElement>(null);
  const all = useMemo(() => d?.legendaries ?? [], [d]), groups = useMemo(() => { const m = new Map<string, Leg[]>(); for (const l of all) { const t = l.type ?? "Other"; m.set(t, [...(m.get(t) ?? []), l]); } return [...m].sort(([a], [b]) => rank(a) - rank(b)); }, [all]);
  const cur = all.find((l) => l.item_id === at), one = useGw2<Gw2Legendaries>(cur?.plannable ? `/gw2/legendary?item_id=${cur.item_id}` : null), gates = one.data?.today;
  const plan = all.filter((l) => l.plannable).length, have = d?.armory_known ? all.filter((l) => (l.held ?? 0) > 0).length : null, shown = type === "all" ? groups : groups.filter(([t]) => t === type);
  /* On a narrow page the answer is above the hall, out of sight of the tile that asked for it */
  useEffect(() => { const b = box.current; if (at === null || !b) return; const r = b.getBoundingClientRect(); if (r.top < 80 || r.top > innerHeight - 200) b.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [at]);
  return (
    <Page art="legendary" on="Hero" hero="Legendary" ad={!!d} title={d && all.length ? `${plan} of ${all.length} legendaries can be planned now` : "Every legendary, and what it takes"} line="Most legendaries end in the Mystic Forge, and the game does not publish forge recipes. So every one used here carries its source, and a legendary without one says so.">
      {!d ? <Gate q={q} what="Every legendary in the game, the ones your armory holds, and a plan against your own materials for each one we have a recipe for." /> : <>
        <Notice />
        <div className="gw__g">
          <Facts list={[[`${plan} / ${all.length}`, "can be planned"], [have ?? "Not read", have === null ? "the armory needs the unlocks permission" : "already in your armory"], [nf(d.forge_recipes_checked), "Mystic Forge recipes with a source"]]} />
          <section className="pl c8" aria-label="The hall">
            <ul className="chs">{[["all", `All ${all.length}`] as const, ...groups.map(([t, l]) => [t, `${typeName(t)} ${l.length}`] as const)].map(([k, l]) => <li key={k}><button type="button" aria-pressed={type === k} onClick={() => setType(k)}>{l}</button></li>)}</ul>
            {shown.map(([t, list]) => (
              <section key={t} aria-label={typeName(t)}>
                <h3>{typeName(t)} <small>{list.filter((i) => i.plannable).length} of {list.length} can be planned</small></h3>
                <ul className="lgs">{list.map((l) => { const mine = (l.held ?? 0) > 0; return <li key={l.item_id} className={`${mine ? "is-held" : ""}${l.plannable ? "" : " is-dim"}`}><button type="button" aria-pressed={at === l.item_id} aria-label={`${title(l)}${mine ? ", in your armory" : ""}${l.plannable ? "" : ", no recipe in yet"}`} title={title(l)} onClick={() => setAt(l.item_id)}>{l.icon ? <img src={l.icon} alt="" width={56} height={56} loading="lazy" /> : <span />}</button></li>; })}</ul>
              </section>
            ))}
          </section>
          <div className="gw__col c4 lgp">
          <section className="pl" ref={box} aria-live="polite">
            {!cur ? <><h2>Pick a legendary</h2><p>You see whether we can plan it, and which of its crafts are limited to one a day.</p></> : <>
              <div className="lgp__h">{cur.icon && <img src={cur.icon} alt="" width={72} height={72} />}<div><h2>{title(cur)}</h2><p>{cur.subtype?.replace(/([a-z])([A-Z])/g, "$1 $2") ?? typeName(cur.type ?? "Other")}</p></div></div>
              <ul className="ls ls--n">
                <li><div><b>Recipe</b></div><em>{cur.plannable === "forge" ? "Mystic Forge, sourced" : cur.plannable === "recipe" ? "Crafted" : "Not in yet"}</em></li>
                {cur.held !== null && <li><div><b>In your armory</b></div><em>{cur.held} of {cur.max_count}</em></li>}
              </ul>
              {cur.plannable && (one.error ? <p role="alert">{one.error.message} <button type="button" className="tyr__txt" onClick={() => void one.reload()}>Try again</button></p> : !one.data ? <p role="status">Reading its plan</p> : gates?.length ? <><h3>One craft a day</h3><ul className="ls ls--n">{gates.map((g) => <li key={g.id}><div><b>{g.name ?? "Unnamed craft"}</b><small>{nf(g.missing)} still needed</small></div><em>{g.crafted_today === null ? "" : g.crafted_today ? "Done today" : "Craft today"}</em></li>)}</ul></> : <p>Nothing left in this plan is limited to one a day.</p>)}
              {(cur.plannable || cur.wiki) && <p className="tyr__lk">{cur.plannable && <a href={`/gw2/planner?item=${cur.item_id}`}>Open the full plan</a>}{cur.wiki && <a href={cur.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</p>}
            </>}
          </section>
          {!!d.forge_sources?.length && <section className="pl"><h2>Where the forge recipes come from</h2>{d.forge_sources.map((s, i) => <p key={s.url ?? i}>{nf(s.recipes)} recipes from {s.url ? <a href={s.url} target="_blank" rel="nofollow noopener noreferrer">{s.label ?? "this source"}</a> : s.label}{day(s.as_of) ? `, as of ${day(s.as_of)}` : ""}.{s.note ? ` ${s.note}` : ""}</p>)}</section>}
          </div>
        </div>
        <RailAd />
      </>}
    </Page>
  );
}
