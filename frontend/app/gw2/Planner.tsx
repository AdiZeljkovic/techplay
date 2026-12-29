"use client";
import { useEffect, useRef, useState } from "react";
import { Gate, Notice, useAccount, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Bar, Facts, Out, Pic } from "./Bits";
import { Page } from "./Frame";
import { coin, day, nf } from "./hero";
import { RARITY } from "./rarity";
import type { Gw2ItemSummary, Gw2Plan, PlanLine, PlanNode } from "./types";

const kind = (r: string | null, t: string | null) => [r, t?.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()].filter(Boolean).join(" ");
const label = (l: PlanLine) => l.name ?? (l.item_id ? `Item ${l.item_id}` : "A currency"), money = (l: PlanLine, n: number) => l.currency_id === 1 ? coin(n) : nf(n);
const address = (id: number, n: number) => `/gw2/planner?item=${id}${n > 1 ? `&n=${n}` : ""}`;

function Branch({ n, depth }: { n: PlanNode; depth: number }) {
  const kids = n.children ?? [], [open, setOpen] = useState(depth < 2);
  const body = <>{n.icon && <img src={n.icon} alt="" width={32} height={32} loading="lazy" />}<span style={{ color: RARITY[n.rarity ?? ""] ?? "var(--x-ink)" }}>{label(n)}</span><b>{n.owned > 0 && depth > 0 ? <><s>{money(n, n.needed)}</s> {n.missing ? money(n, n.missing) : "Owned"}</> : money(n, n.needed)}</b></>;
  return (
    <li className={n.missing === 0 && depth > 0 ? "is-have" : ""}>
      {kids.length ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><i aria-hidden="true">{open ? "−" : "+"}</i>{body}</button> : <div><i aria-hidden="true" />{body}</div>}
      {open && kids.length > 0 && <ul>{kids.map((k, i) => <Branch key={`${k.item_id}-${k.currency_id}-${i}`} n={k} depth={depth + 1} />)}</ul>}
    </li>
  );
}

/* Name the thing, see what it takes with what the account already owns taken off once. The server spends one stock across the whole
   tree. What nobody sells is listed beside the gold and never added in, because there is no exchange rate for it. */
/* Every part already in the bank or a bag, at whatever depth it closes a branch. Each draws on its own share of the stock, so they add up. */
const mine = (n: PlanNode): number => (n.currency_id ? 0 : n.owned) + (n.children ?? []).reduce((s, k) => s + mine(k), 0);

export function Planner() {
  const { state, conn, setOpen } = useAccount();
  const [q, setQ] = useState(""), [term, setTerm] = useState(""), [pick, setPick] = useState<{ id: number; name?: string } | null>(null), [n, setN] = useState(1), [ask, setAsk] = useState(1);
  const box = useRef<HTMLInputElement>(null), ready = state === "ready";
  useEffect(() => { const t = setTimeout(() => setTerm(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => { const t = setTimeout(() => setAsk(n), 300); return () => clearTimeout(t); }, [n]);
  const found = useGw2<Gw2ItemSummary[]>(term.length >= 2 ? `/gw2/items?q=${encodeURIComponent(term)}` : null), hits = q.trim().length >= 2 ? (found.data ?? []).slice(0, 8) : [];
  const plan = useGw2<Gw2Plan>(pick ? `/gw2/plan?item_id=${pick.id}&quantity=${ask}` : null, { keep: true }), p = plan.data && plan.data.target.item_id === pick?.id ? plan.data : null;

  const choose = (id: number, count = 1, name?: string) => { setPick({ id, name }); setN(count); setAsk(count); setQ(""); history.replaceState(history.state, "", address(id, count)); };
  /* ?item= opens a plan straight away, the way the Ascended page hands a piece over */
  useEffect(() => {
    const u = new URLSearchParams(location.search), id = Number(u.get("item"));
    if (Number.isInteger(id) && id > 0) choose(id, Math.max(1, Math.min(250, Math.floor(Number(u.get("n"))) || 1)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (v: number) => { const c = Math.max(1, Math.min(250, v)); setN(c); if (pick) history.replaceState(history.state, "", address(pick.id, c)); };

  const lines = [...(p?.shopping_list ?? [])].sort((a, b) => Number(!!a.currency_id) - Number(!!b.currency_id) || b.missing - a.missing), counted = !!conn?.last_full_sync_at && conn.permissions.includes("inventories");
  const left = lines.filter((l) => !l.currency_id).reduce((s, l) => s + l.missing, 0), held = (p?.tree.children ?? []).reduce((s, n) => s + mine(n), 0);
  const free = [...(p?.prices?.not_tradable ?? []).map((l) => ({ key: `i${l.item_id}`, text: `${nf(l.missing)} ${l.name ?? `Item ${l.item_id}`}` })), ...(p?.prices?.currencies ?? []).map((c) => ({ key: `c${c.currency_id}`, text: `${nf(c.missing)} ${c.name ?? "of a currency"}` }))];
  const req = p?.requires, learn = p?.recipes_to_learn ?? [];

  return (
    <Page art="crafting" on="Crafting planner" title="Crafting planner" line="Name the thing you want. We count what you already own and tell you what is left to get." ad={!!p?.craftable}>
      {!ready ? <><Gate what="Name an item and see what is left to get once everything you already own is taken off." /><p className="tyr__lk"><a href="/gw2/database">Browse the recipes, no account needed</a></p></> : <>
        <Notice />
        <div className="gw__g">
          <section className="pl pln">
            <div className="pln__f">
              <label className="fld"><span>What do you want to make?</span><input ref={box} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zojja's Claymore, Mithril Ingot, Vision Crystal" aria-controls={hits.length ? "pln-hits" : undefined} autoComplete="off" /></label>
              {hits.length > 0 && <ul className="pln__hits" id="pln-hits" aria-busy={found.asking}>{hits.map((i) => <li key={i.id}><button type="button" onClick={() => choose(i.id, 1, i.name)}><Pic src={i.icon} n={36} /><span><b style={{ color: RARITY[i.rarity ?? ""] }}>{i.name}</b><small>{kind(i.rarity, i.type)}</small></span></button></li>)}</ul>}
            </div>
            {found.error && <p className="tyr__err" role="alert">{found.error.message}</p>}
            {q.trim().length >= 2 && term === q.trim() && found.data && hits.length === 0 && <p className="tyr__fine" role="status">Nothing by that name. Try part of it.</p>}
            {!pick ? null : !p ? (plan.error ? <p role="alert">{plan.error.message}</p> : plan.data === null ? <p>{plan.message ?? "We have not finished reading your account yet."}</p> : <p role="status">Working out {pick.name ?? "the plan"}</p>) : (
              <div className="pln__t">
                <Pic src={p.target.icon} n={72} />
                <div>
                  <h2 style={{ color: RARITY[p.target.rarity ?? ""] }}>{p.target.name}</h2>
                  <p>{kind(p.target.rarity, p.target.type)}{req?.disciplines.length ? `. Made by ${req.disciplines.join(" or ")}, rating ${req.min_rating}` : ""}{p.tree.forge ? ". Made in the Mystic Forge" : ""}.{req && conn?.last_full_sync_at && conn.permissions.includes("characters") ? (req.have_it ? " One of your characters can make it." : " None of your characters can make it yet.") : ""}{p.already_have > 0 ? ` You already have ${nf(p.already_have)}.` : ""}</p>
                  <p className="tyr__lk"><a href={`/gw2/database/crafting/${p.target.item_id}`}>The recipe in the database</a>{p.target.wiki && <a href={p.target.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</p>
                </div>
                <div className="pln__n" role="group" aria-label="How many">
                  <button type="button" onClick={() => count(n - 1)} disabled={n <= 1} aria-label="One fewer">−</button>
                  <input type="number" inputMode="numeric" min={1} max={250} value={n} aria-label="How many" onChange={(e) => count(Math.floor(Number(e.target.value)) || 1)} onFocus={(e) => e.target.select()} />
                  <button type="button" onClick={() => count(n + 1)} disabled={n >= 250} aria-label="One more">+</button>
                </div>
              </div>
            )}
          </section>
          {!pick && <>
            <section className="pl c4 dr"><h2><a href="/gw2/ascended">Your ascended armour</a></h2><p>The six pieces for one of your characters, already counted together.</p></section>
            <section className="pl c4 dr"><h2><a href="/gw2/legendary">Legendaries</a></h2><p>Every one we have a sourced recipe for, ready to plan.</p></section>
            <section className="pl c4 dr is-lone"><h2><a href="/gw2/database">All recipes</a></h2><p>Look through them by rarity and kind, and plan the one you like.</p></section>
          </>}
          {p && plan.error && <p className="tyr__err" role="alert">{plan.error.message}</p>}
          {p && !p.craftable && <section className="pl"><p>This item has no recipe of its own, so there is nothing to plan.</p></section>}
          {p?.craftable && <>
            <Facts list={[[nf(left), "materials still to get"], [counted ? nf(held) : "?", counted ? "parts already yours" : "owned: not read yet"], ...(p.prices ? [[coin(p.prices.buy_now), "to buy the rest now"], [coin(p.prices.bid_and_wait), "with orders, and waiting"]] as [string, string][] : [])]} />
            <section className="pl c7" aria-labelledby="pln-list" aria-busy={plan.asking || ask !== n}>
              <h2 id="pln-list">Shopping list</h2>
              <p className="tyr__fine">{counted ? "Bank, material storage and every character's bags, spent once across the whole recipe." : <>We have not read what you own, so nothing is taken off. <button type="button" className="tyr__txt" onClick={() => setOpen(true)}>Your key</button> needs the inventories permission and a full read.</>}</p>
              <ul className="ls">{lines.map((l) => (
                <li key={`${l.item_id}-${l.currency_id ?? ""}`} className={l.missing === 0 ? "is-dim" : ""}>
                  <Pic src={l.icon} />
                  <div><b style={{ color: RARITY[l.rarity ?? ""] ?? "var(--x-ink)" }}><Out w={l.wiki}>{label(l)}</Out></b>{counted && !l.currency_id && <Bar a={l.owned} b={l.needed} />}<small>{l.currency_id ? "A currency, not a material" : counted ? `${nf(l.owned)} of ${nf(l.needed)} yours` : "Needed"}</small></div>
                  <em>{l.missing === 0 ? <span className="is-ok">Done</span> : money(l, l.missing)}</em>
                </li>
              ))}</ul>
            </section>
            <div className="gw__col c5">
              <section className="pl" aria-labelledby="pln-tree">
                <h2 id="pln-tree">What it is made from</h2>
                <p className="tyr__fine">A part you already own closes its branch.</p>
                <ul className="tree"><Branch key={p.target.item_id} n={p.tree} depth={0} /></ul>
                <ForgeNote n={p.tree} />
              </section>
              {learn.length > 0 && <section className="pl"><h2>Recipes to learn first</h2><p className="tyr__fine">Taught by a recipe sheet, not by the discipline.</p><ul className="ls">{learn.map((r) => <li key={r.recipe_id}><Pic src={r.icon} /><div><b><Out w={r.wiki}>{r.name ?? `Item ${r.item_id}`}</Out></b><small>{r.disciplines.join(", ")}</small></div></li>)}</ul></section>}
              <section className="pl">
                <h2>Not on the Trading Post</h2>
                {free.length > 0 ? <ul className="todo">{free.map((l) => <li key={l.key}>{l.text}</li>)}</ul> : <p>{p.prices ? "Everything left can be bought there." : "No trading post prices have been read yet."}</p>}
                <p className="tyr__fine">Prices are read overnight{day(p.prices?.observed_at) ? `, last on ${day(p.prices?.observed_at)}` : ""}. Vendors, currencies, time gates and drops are listed, never added in: there is no exchange rate between them and gold.</p>
              </section>
            </div>
          </>}
        </div>
        {p?.craftable && <RailAd />}
      </>}
    </Page>
  );
}

/* The game does not publish forge recipes, so whoever wrote one down is named under it */
function ForgeNote({ n }: { n: PlanNode }) {
  const all = new Map<string, NonNullable<PlanNode["forge"]>>(); let random = false;
  const walk = (x: PlanNode) => { if (x.forge) { all.set(x.forge.source_url ?? x.forge.source_label ?? "", x.forge); random ||= x.forge.random; } x.children?.forEach(walk); };
  walk(n);
  if (!all.size) return null;
  return <p className="tyr__fine">Mystic Forge recipes from {[...all.values()].map((f, i) => <span key={i}>{i > 0 && ", "}{f.source_url ? <a href={f.source_url} target="_blank" rel="nofollow noopener noreferrer">{f.source_label ?? "this source"}</a> : f.source_label ?? "our editors"}{day(f.checked_at) ? ` (${day(f.checked_at)})` : ""}</span>)}.{random ? " Some of them are random, so their counts are averages." : ""}</p>;
}