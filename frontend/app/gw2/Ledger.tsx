"use client";
import { useState } from "react";
import { Connection, Gate, Notice, useAccount, useGw2 } from "./Account";
import { Bar, Facts, Out, Pic } from "./Bits";
import { Page } from "./Frame";
import { ago, coin, day, nf } from "./hero";
import type { Gw2AccountOverview, Gw2OwnedProduct } from "./types";

const LABELS = { skins: "Wardrobe skins", minis: "Miniatures", outfits: "Outfits", titles: "Titles" } as const;
const EVENT: Record<string, string> = { raid_encounter_cleared: "Raid encounter", achievement_completed: "Achievement finished", ascended_piece: "Ascended piece", world_boss_killed: "World boss" };
/* An encounter arrives with the game's own id and no name */
const words = (s: string) => { const t = s.replace(/_/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };

export function Ledger() {
  const { conn } = useAccount(), q = useGw2<Gw2AccountOverview>("/gw2/account"), d = q.data, list = d?.ownership ?? [], arm = d?.legendary_armory ?? null, col = d?.collections ?? null, tp = d?.trading_post ?? null, past = d?.history;
  const [cheap, setCheap] = useState<"skins" | "minis" | "outfits">("skins");
  const name = (k: string) => list.find((p) => p.key === k)?.name ?? k;
  /* What cannot be told is shown as unknown, never as not owned */
  const label = (p: Gw2OwnedProduct) => p.owned === null ? (p.how === "unknown" ? "The game does not say" : "Unknown") : !p.owned ? "Not owned" : p.how === "free" ? "Free" : p.how === "included" ? `Comes with ${p.with.map(name).join(" and ")}` : "Owned";
  const came = list.filter((p) => p.owned && (p.how === "included" || (p.how === "free" && p.kind === "living_world")));
  return (
    <Page art="account" on="Hero" hero="Account" title={conn?.account_name ?? "Your account"} line={conn?.last_synced_at ? `Last read ${ago(conn.last_synced_at)}.` : "What the account holds, and what the key can see."}>
      {!d ? <Gate q={q} what="What you own, your legendary armory, the trading post, your collections, and the key we read them with." /> : <>
        <Notice />
        <div className="gw__g">
          <Facts list={[[arm ? `${arm.owned_count} / ${arm.in_catalogue}` : "Not shared", "legendaries in the armory"], [col ? `${nf(col.counts.skins.have)} / ${nf(col.counts.skins.total)}` : "Not shared", "wardrobe skins"], [tp ? coin(tp.waiting.coins) : "Not shared", "waiting at the trading post"]]} />

          <section className="pl c8" aria-labelledby="tyr-own">
            <h2 id="tyr-own">What you own</h2>
            <p className="tyr__fine">{came.length > 0 ? `Since 13 October 2026 these come with what you have, or are free: ${came.map((p) => p.name).join(", ")}.` : "What the game reports, what came with it, and what it does not say."}</p>
            <ul className="own">{list.map((p) => <li key={p.key} className={p.owned === true ? "is-yes" : p.owned === null ? "is-q" : "is-no"}><i aria-hidden="true">{p.owned === true ? "✓" : p.owned === null ? "?" : "–"}</i><div><b>{p.name}</b><small>{label(p)}</small>{p.grants && <p>{p.grants}{p.grants_source && <> <a href={p.grants_source.url} target="_blank" rel="nofollow noopener noreferrer">Source</a></>}</p>}{p.note && <p>{p.note}{p.source && <> <a href={p.source.url} target="_blank" rel="nofollow noopener noreferrer">Source</a></>}</p>}</div></li>)}</ul>
          </section>
          <div className="gw__col c4">
            <section className="pl"><h2>Your connection</h2><Connection /></section>
            <section className="pl"><h2>Since you connected</h2>{past?.events.length ? <ul className="ls ls--n">{past.events.slice(0, 8).map((e, i) => <li key={`${e.type}${e.id}${i}`}><div><b>{e.name ?? words(String(e.id ?? e.type))}</b><small>{EVENT[e.type] ?? words(e.type)}, {day(e.occurred_at)}</small></div></li>)}</ul> : <p>Nothing has changed between our reads yet.</p>}<p className="tyr__fine">{day(past?.tracked_since) ? `We have been watching since ${day(past?.tracked_since)}. ` : ""}Guild Wars 2 keeps no history of its own, so nothing before that can be recovered.</p></section>
          </div>

          <section className="pl c4 is-lone" aria-labelledby="tyr-arm">
            <h2 id="tyr-arm">Legendary armory</h2>
            {!arm ? <p>Your key does not include the unlocks permission, or we have not read it yet.</p> : arm.owned.length === 0 ? <p>No legendaries in the armory yet.</p> : <><ul className="ls">{arm.owned.map((l) => <li key={l.item_id}><Pic src={l.icon} /><div><b><Out w={l.wiki}>{l.name ?? `Item ${l.item_id}`}</Out></b><small>{l.type && words(l.type.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase())}</small></div><em>{l.count}{l.max_count !== null ? ` of ${l.max_count}` : ""}</em></li>)}</ul><p className="tyr__fine">The second figure is how many the armory can use. Rings and accessories take two, some weapons more.</p></>}
            <p className="tyr__lk"><a href="/gw2/legendary">Every legendary, and what it takes</a></p>
          </section>
          <section className="pl c8" aria-labelledby="tyr-tp">
            <h2 id="tyr-tp">Trading post</h2>
            {!tp ? <p>Your key does not include the tradingpost permission, or we have not read it yet.</p> : <>
              <dl className="coin"><div><dt>Waiting at the counter</dt><dd>{coin(tp.waiting.coins)}</dd></div><div><dt>Held in {tp.buys.length} buy {tp.buys.length === 1 ? "order" : "orders"}</dt><dd>{coin(tp.in_buy_orders)}</dd></div><div><dt>Listed in {tp.sells.length} sell {tp.sells.length === 1 ? "order" : "orders"}, before the cut</dt><dd>{coin(tp.listed_for)}</dd></div></dl>
              {tp.waiting.items.length > 0 && <><h3>Waiting for you</h3><ul className="ls ls--2">{tp.waiting.items.map((i) => <li key={i.item_id}><Pic src={i.icon} /><div><b><Out w={i.wiki}>{i.name ?? `Item ${i.item_id}`}</Out></b></div><em>×{nf(i.count)}</em></li>)}</ul></>}
              {([["Buy orders", tp.buys], ["Sell orders", tp.sells]] as const).map(([t, l]) => l.length > 0 && <div key={t}><h3>{t}</h3><ul className="ls ls--2">{l.map((o, i) => <li key={`${o.item_id}${i}`}><Pic src={o.icon} /><div><b><Out w={o.wiki}>{o.name ?? `Item ${o.item_id}`}</Out></b><small>{nf(o.quantity)} at {coin(o.price)} each</small></div><em>{coin(o.price * o.quantity)}</em></li>)}</ul></div>)}
              <p className="tyr__fine">We do not say whether you have been undercut. The market moves faster than our prices.</p>
            </>}
          </section>

          <section className="pl" aria-labelledby="tyr-co">
            <h2 id="tyr-co">Collections</h2>
            {!col ? <p>Your key does not include the unlocks permission, or we have not read your collections yet.</p> : <>
              <ul className="cols">{(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => <li key={k}><b>{nf(col.counts[k].have)} <small>of {nf(col.counts[k].total)}</small></b><span>{LABELS[k]}</span><Bar a={col.counts[k].have} b={col.counts[k].total} /></li>)}</ul>
              <div className="pl__h"><h3>Cheapest you are missing</h3><ul className="chs">{(["skins", "minis", "outfits"] as const).map((k) => <li key={k}><button type="button" aria-pressed={cheap === k} onClick={() => setCheap(k)}>{LABELS[k]}</button></li>)}</ul></div>
              {col.cheapest[cheap].length === 0 ? <p>Nothing missing is on the trading post.</p> : <ul className="ls ls--2">{col.cheapest[cheap].map((r) => <li key={r.piece_id}><Pic src={r.icon ?? r.item_icon} /><div><b><Out w={r.wiki}>{r.name ?? r.item_name}</Out></b></div><em>{coin(r.sell_unit)}</em></li>)}</ul>}
              <p className="tyr__fine">Prices are per piece and never added up: most of a collection cannot be bought at all.{day(col.prices_observed_at) ? ` Read on ${day(col.prices_observed_at)}.` : ""}</p>
            </>}
          </section>
        </div>
      </>}
    </Page>
  );
}
