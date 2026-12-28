"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Craftable } from "@/lib/gw2";
import { useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import { RARITY } from "./rarity";
import type { Node } from "./Tree";

type Price = { sell_unit: number; buy_unit: number };
type Recipe = { item: any; craftable: boolean; requires?: { disciplines?: string[]; min_rating?: number } | null; forge?: unknown; tree: Node; prices?: { materials?: { per_item?: Record<string, Price> } | null; observed_at?: string } | null };
type Line = { key: string; id: number | null; name: string; icon: string | null; rarity: string | null; need: number; have: number; left: number; currency: boolean };
type Step = Node & { have: number; left: number; kids: Step[] };

const nf = (n: number) => n.toLocaleString("en-GB");
const coin = (c: number) => { const g = Math.floor(c / 10000), s = Math.floor((c % 10000) / 100), k = c % 100; return [g ? `${nf(g)}g` : "", s ? `${s}s` : "", !g && k ? `${k}c` : ""].filter(Boolean).join(" ") || "0c"; };

/* The stock is spent once, top down: an intermediate you already own closes its whole branch, and a material that turns up
   down several branches is taken from one pool, so no branch reports a shortfall smaller than it is */
function plan(root: Node, q: number, stock: Record<string, number> | null) {
  const pool: Record<string, number> = { ...(stock ?? {}) }, lines = new Map<string, Line>();
  const walk = (n: Node, need: number, top: boolean): Step => {
    const id = n.item_id, own = !top && id && stock ? Math.min(need, pool[id] ?? 0) : 0;
    if (own && id) pool[id] -= own;
    const left = need - own, kids = n.children ?? [];
    if (!kids.length) {
      const key = id ? `i${id}` : `c${n.currency_id ?? n.name}`, l = lines.get(key);
      if (l) { l.need += need; l.have += own; l.left += left; } else lines.set(key, { key, id, name: n.name, icon: n.icon, rarity: n.rarity, need, have: own, left, currency: !id });
    }
    return { ...n, needed: need, have: own, left, kids: left > 0 ? kids.map((k) => walk(k, Math.ceil((k.needed * left) / Math.max(1, n.needed)), false)) : [] };
  };
  const tree = walk(root, q * Math.max(1, root.needed), true);
  return { tree, lines: [...lines.values()].sort((a, b) => Number(a.currency) - Number(b.currency) || b.left - a.left || a.name.localeCompare(b.name)) };
}

function Branch({ n, depth }: { n: Step; depth: number }) {
  const [open, setOpen] = useState(depth < 2), kids = n.kids;
  const body = <>{n.icon && <img src={n.icon} alt="" width={36} height={36} loading="lazy" />}<span style={{ color: RARITY[n.rarity ?? ""] ?? "#fff" }}>{n.name}</span><b>{n.have > 0 ? <><s>{nf(n.needed)}</s> {n.left ? nf(n.left) : "Owned"}</> : nf(n.needed)}</b></>;
  return (
    <li className={n.left === 0 && depth > 0 ? "is-have" : ""}>
      {kids.length ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><i aria-hidden="true">{open ? "−" : "+"}</i>{body}</button> : <div><i aria-hidden="true" />{body}</div>}
      {open && kids.length > 0 && <ul>{kids.map((k, i) => <Branch key={`${k.item_id}-${k.currency_id}-${i}`} n={k} depth={depth + 1} />)}</ul>}
    </li>
  );
}

/* Name the thing, see what it takes with what the account already owns taken off once. Prices are the overnight Trading Post read;
   what nobody sells is listed beside the gold and never added in, because there is no exchange rate for it. */
export function Planner({ items }: { items: Craftable[] }) {
  const { snap, setOpen } = useAccount(), stock = snap.hero?.stock ?? null;
  const [q, setQ] = useState(""), [pick, setPick] = useState<Craftable | null>(null), [n, setN] = useState(1), [r, setR] = useState<Recipe | null>(null), [state, setState] = useState<"idle" | "busy" | "gone">("idle");
  const box = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => { const t = q.trim().toLowerCase(); return t.length < 2 ? [] : items.filter((i) => i.name.toLowerCase().includes(t)).sort((a, b) => Number(!a.name.toLowerCase().startsWith(t)) - Number(!b.name.toLowerCase().startsWith(t)) || a.name.localeCompare(b.name)).slice(0, 8); }, [q, items]);

  const choose = (i: Craftable, count = 1) => {
    setPick(i); setN(count); setQ(""); setR(null); setState("busy");
    history.replaceState(history.state, "", `/gw2/planner?item=${i.id}${count > 1 ? `&n=${count}` : ""}${/[?&]as=member\b/.test(location.search) ? "&as=member" : ""}`);
    fetch(`/api/gw2/recipe?id=${i.id}`).then((x) => (x.ok ? x.json() : Promise.reject())).then((d: Recipe) => { setR(d); setState("idle"); }).catch(() => setState("gone"));
  };
  /* ?item= opens a plan straight away, the way the Ascended page hands a piece over */
  useEffect(() => {
    const p = new URLSearchParams(location.search), id = Number(p.get("item")), it = items.find((x) => x.id === id);
    if (it) choose(it, Math.max(1, Math.min(250, Number(p.get("n")) || 1))); else box.current?.focus();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (v: number) => { const c = Math.max(1, Math.min(250, v)); setN(c); if (pick) history.replaceState(history.state, "", `/gw2/planner?item=${pick.id}${c > 1 ? `&n=${c}` : ""}${/[?&]as=member\b/.test(location.search) ? "&as=member" : ""}`); };

  const p = useMemo(() => (r?.craftable && r.tree ? plan(r.tree, n, stock) : null), [r, n, stock]);
  const per = r?.prices?.materials?.per_item ?? {};
  const priced = p?.lines.filter((l) => l.left > 0 && l.id && per[l.id]) ?? [], unpriced = p?.lines.filter((l) => l.left > 0 && !(l.id && per[l.id])) ?? [];
  const now = priced.reduce((s, l) => s + l.left * per[l.id!].sell_unit, 0), wait = priced.reduce((s, l) => s + l.left * per[l.id!].buy_unit, 0);
  const left = p?.lines.filter((l) => !l.currency).reduce((s, l) => s + l.left, 0) ?? 0, held = p?.lines.reduce((s, l) => s + l.have, 0) ?? 0;

  return (
    <main id="main" className="tyr">
      <Banner art="crafting" on="Database" title="Crafting planner" line="Name the thing you want. We count what you already own, bank, material storage and every character's bags, and tell you what is left.">
        <div className="pln__find">
          <label><span>What do you want to make?</span><input ref={box} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zojja's Claymore, Mithril Ingot, Vision Crystal" aria-controls={hits.length ? "pln-hits" : undefined} autoComplete="off" /></label>
          {hits.length > 0 && <ul className="pln__hits" id="pln-hits">{hits.map((i) => <li key={i.id}><button type="button" onClick={() => choose(i)}><img src={i.icon} alt="" width={36} height={36} loading="lazy" /><span><b style={{ color: RARITY[i.rarity] }}>{i.name}</b><small>{i.rarity} {i.type.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}</small></span></button></li>)}</ul>}
          {q.trim().length >= 2 && hits.length === 0 && <p className="tyr__fine" role="status">No reviewed item has that name. Try part of it.</p>}
        </div>
      </Banner>
      <div className="wrap tyr__next">
        <SampleNote />
        {!pick ? <p className="tyr__none">Start with the search above. Any of the {nf(items.length)} reviewed items in the database can be planned.</p> : (
          <>
            <section className="pln__t" aria-labelledby="pln-h">
              <img src={pick.icon} alt="" width={72} height={72} />
              <div>
                <h2 id="pln-h" style={{ color: RARITY[pick.rarity] }}>{pick.name}</h2>
                <p>{pick.rarity} {pick.type.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}{r?.requires?.disciplines?.length ? `. Made by ${r.requires.disciplines.join(" or ")}, rating ${r.requires.min_rating}` : ""}{r?.forge ? ". Made in the Mystic Forge" : ""}.</p>
                <p className="tyr__lk"><a href={`/gw2/database/crafting/${pick.id}-${pick.slug}`}>The recipe in the database</a></p>
              </div>
              <div className="pln__n" role="group" aria-label="How many">
                <button type="button" onClick={() => count(n - 1)} disabled={n <= 1} aria-label="One fewer">−</button>
                <output aria-live="polite">{n}</output>
                <button type="button" onClick={() => count(n + 1)} disabled={n >= 250} aria-label="One more">+</button>
              </div>
            </section>
            {state === "busy" ? <p className="tyr__none" role="status">Reading the recipe</p> : state === "gone" ? <p className="tyr__none" role="alert">The recipe did not load. Pick the item again in a moment.</p> : !p ? <p className="tyr__none">This item has no recipe of its own, so there is nothing to plan.</p> : (
              <>
                <ul className="tyr__facts">
                  <li><b>{nf(left)}</b><span>materials still to get</span></li>
                  <li><b>{stock ? nf(held) : "?"}</b><span>{stock ? "already yours, counted once" : snap.source === "key" ? "owned: the key has no inventories permission" : "owned: not read"}</span></li>
                  <li><b>{priced.length ? coin(now) : "0c"}</b><span>to buy the rest now{priced.length ? `, or ${coin(wait)} with orders` : ""}</span></li>
                </ul>
                <div className="tyr__rg">
                  <section aria-labelledby="pln-list">
                    <h2 id="pln-list" className="tyr__h">Shopping list</h2>
                    <p className="tyr__fine">{stock ? "Bank, material storage and every character's bags, spent once across the whole recipe." : <>Nothing is counted as yours. <button type="button" className="tyr__txt" onClick={() => setOpen(true)}>Read your own account</button> with the inventories permission to take it off.</>}</p>
                    <ul className="pln__l">{p.lines.map((l) => (
                      <li key={l.key} className={l.left === 0 ? "is-have" : ""}>
                        {l.icon ? <img src={l.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}
                        <div><b style={{ color: RARITY[l.rarity ?? ""] ?? "#fff" }}>{l.name}</b><i><u style={{ width: `${(l.have / Math.max(1, l.need)) * 100}%` }} /></i><small>{l.currency ? "A currency, not a material" : `${nf(l.have)} of ${nf(l.need)} yours`}</small></div>
                        <em>{l.left === 0 ? "Done" : nf(l.left)}</em>
                      </li>
                    ))}</ul>
                    <p className="tyr__fine">Counts scale with how many you make. A recipe that makes several at once can need a little less than shown.</p>
                  </section>
                  <section aria-labelledby="pln-tree">
                    <h2 id="pln-tree" className="tyr__h">What it is made from</h2>
                    <p className="tyr__fine">A part you already own closes its branch.</p>
                    <ul className="tyr__tree pln__tree"><Branch n={p.tree} depth={0} /></ul>
                    <div className="tyr__coin">
                      <h3>For what is left</h3>
                      <dl><div><dt>Buy now</dt><dd>{coin(now)}</dd></div><div><dt>Place orders and wait</dt><dd>{coin(wait)}</dd></div></dl>
                      {unpriced.length > 0 && <><h3>Not on the Trading Post</h3><ul className="pln__np">{unpriced.map((l) => <li key={l.key}>{nf(l.left)} {l.name}</li>)}</ul></>}
                      <p className="tyr__fine">Prices are read overnight. Vendors, currencies, time gates and drops are listed, never added in: there is no exchange rate between them and gold.</p>
                    </div>
                  </section>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
