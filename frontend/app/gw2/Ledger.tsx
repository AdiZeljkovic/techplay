"use client";
import { Connection, Gate, Notice, useAccount, useGw2 } from "./Account";
import { Banner } from "./Frame";
import { ago, coin, day, nf } from "./hero";
import type { Gw2AccountOverview, Gw2OwnedProduct } from "./types";

const LABELS = { skins: "Wardrobe skins", minis: "Miniatures", outfits: "Outfits", titles: "Titles" } as const;
const EVENT: Record<string, string> = { raid_encounter_cleared: "Raid encounter", achievement_completed: "Achievement finished", ascended_piece: "Ascended piece", world_boss_killed: "World boss" };
/* An encounter arrives with the game's own id and no name */
const words = (s: string) => { const t = s.replace(/_/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };

export function Ledger() {
  const { conn } = useAccount(), q = useGw2<Gw2AccountOverview>("/gw2/account"), d = q.data, list = d?.ownership ?? [], arm = d?.legendary_armory ?? null, col = d?.collections ?? null, tp = d?.trading_post ?? null, past = d?.history;
  const name = (k: string) => list.find((p) => p.key === k)?.name ?? k;
  /* What cannot be told is shown as unknown, never as not owned */
  const label = (p: Gw2OwnedProduct) => p.owned === null ? (p.how === "unknown" ? "the game does not say" : "unknown") : !p.owned ? "not owned" : p.how === "free" ? "free" : p.how === "included" ? `comes with ${p.with.map(name).join(" and ")}` : "owned";
  const came = list.filter((p) => p.owned && (p.how === "included" || (p.how === "free" && p.kind === "living_world")));
  return (
    <main id="main" className="tyr">
      <Banner art="account" on="Hero" hero="Account" title={conn?.account_name ?? "Your account"} line={conn?.last_synced_at ? `Last read ${ago(conn.last_synced_at)}.` : "What the account holds, and what the key can see."} />
      <div className="wrap tyr__next">
        {!d ? <Gate q={q} what="What you own, your legendary armory, the trading post, your collections, and the key we read them with." /> : <>
          <Notice />
          <ul className="tyr__facts"><li><b>{arm ? `${arm.owned_count} / ${arm.in_catalogue}` : "Not shared"}</b><span>legendaries in the armory</span></li><li><b>{col ? `${nf(col.counts.skins.have)} / ${nf(col.counts.skins.total)}` : "Not shared"}</b><span>wardrobe skins</span></li><li><b>{tp ? coin(tp.waiting.coins) : "Not shared"}</b><span>waiting at the trading post</span></li></ul>
          <div className="tyr__two">
            <div className="tyr__stack">
              <section aria-labelledby="tyr-own">
                <h2 id="tyr-own" className="tyr__h">What you own</h2>
                <p className="tyr__fine">What the game reports, what came with it, and what it does not say.</p>
                {came.length > 0 && <p className="tyr__sub2">Since 13 October 2026 these come with what you have, or are free: {came.map((p) => p.name).join(", ")}.</p>}
                <ul className="tyr__own">{list.map((p) => <li key={p.key} className={p.owned === true ? "is-yes" : p.owned === null ? "is-q" : "is-no"}><i aria-hidden="true">{p.owned === true ? "✓" : p.owned === null ? "?" : "–"}</i><div><b>{p.name}</b><small>{label(p)}</small>{p.grants && <p>{p.grants}{p.grants_source && <> <a href={p.grants_source.url} target="_blank" rel="nofollow noopener noreferrer">Source</a></>}</p>}{p.note && <p>{p.note}{p.source && <> <a href={p.source.url} target="_blank" rel="nofollow noopener noreferrer">Source</a></>}</p>}</div></li>)}</ul>
              </section>
              <section aria-labelledby="tyr-arm">
                <h2 id="tyr-arm" className="tyr__h">Legendary armory</h2>
                {!arm ? <p className="tyr__none">Your key does not include the unlocks permission, or we have not read it yet.</p> : arm.owned.length === 0 ? <p className="tyr__none">No legendaries in the armory yet. <a href="/gw2/legendary">See what each one takes</a></p> : <><ul className="tyr__win2">{arm.owned.map((l) => <li key={l.item_id}>{l.icon ? <img src={l.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}<div><small>{l.type && words(l.type.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase())}</small><b>{l.name ?? `Item ${l.item_id}`}</b><em>{l.count}{l.max_count !== null ? ` / ${l.max_count}` : ""}</em></div></li>)}</ul><p className="tyr__fine">The second figure is how many the armory can use. Rings and accessories take two, some weapons more. <a href="/gw2/legendary">Every legendary</a></p></>}
              </section>
              <section aria-labelledby="tyr-tp">
                <h2 id="tyr-tp" className="tyr__h">Trading post</h2>
                {!tp ? <p className="tyr__none">Your key does not include the tradingpost permission, or we have not read it yet.</p> : (
                  <>
                    <ul className="tyr__facts tyr__f4"><li><b>{coin(tp.waiting.coins)}</b><span>waiting at the counter</span></li><li><b>{tp.waiting.items.length}</b><span>item stacks waiting</span></li><li><b>{coin(tp.in_buy_orders)}</b><span>held in {tp.buys.length} buy orders</span></li><li><b>{coin(tp.listed_for)}</b><span>listed in {tp.sells.length} sell orders, before the trading post's cut</span></li></ul>
                    {tp.waiting.items.length > 0 && <ul className="tyr__win2">{tp.waiting.items.map((i) => <li key={i.item_id}>{i.icon ? <img src={i.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}<div><b>{i.count}× {i.name ?? `Item ${i.item_id}`}</b></div></li>)}</ul>}
                    <div className="tyr__three">{([["Buy orders", tp.buys], ["Sell orders", tp.sells]] as const).map(([t, l]) => l.length > 0 && <div key={t}><h3 className="tyr__h3">{t}</h3><ul className="tyr__ex">{l.map((o, i) => <li key={`${o.item_id}${i}`}><b>{nf(o.quantity)}× {o.name ?? `Item ${o.item_id}`}</b><small>{coin(o.price)} each</small></li>)}</ul></div>)}</div>
                    <p className="tyr__fine">We do not say whether you have been undercut. The market moves faster than our prices.</p>
                  </>
                )}
              </section>
              <section aria-labelledby="tyr-co">
                <h2 id="tyr-co" className="tyr__h">Collections</h2>
                {!col ? <p className="tyr__none">Your key does not include the unlocks permission, or we have not read your collections yet.</p> : (
                  <>
                    <ul className="tyr__pr tyr__pr4">{(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => <li key={k}><span>{LABELS[k]}</span><b>{nf(col.counts[k].have)} / {nf(col.counts[k].total)}</b><i><u style={{ width: `${col.counts[k].have / Math.max(1, col.counts[k].total) * 100}%` }} /></i></li>)}</ul>
                    <div className="tyr__three">{(["skins", "minis", "outfits"] as const).map((k) => <div key={k}><h3 className="tyr__h3">Cheapest missing {LABELS[k].toLowerCase()}</h3>{col.cheapest[k].length === 0 ? <p className="tyr__fine">Nothing missing is on the trading post.</p> : <ul className="tyr__ex">{col.cheapest[k].map((r) => <li key={r.piece_id}>{r.wiki ? <a href={r.wiki.url} target="_blank" rel="noopener noreferrer"><b>{r.name ?? r.item_name}</b></a> : <b>{r.name ?? r.item_name}</b>}<small>{coin(r.sell_unit)}</small></li>)}</ul>}</div>)}</div>
                    <p className="tyr__fine">Prices are per piece and never added up: most of a collection cannot be bought at all.{day(col.prices_observed_at) ? ` Read on ${day(col.prices_observed_at)}.` : ""}</p>
                  </>
                )}
              </section>
            </div>
            <div>
              <section className="tyr__sec"><h2>Your connection</h2><Connection /></section>
              <section className="tyr__sec tyr__gap"><h2>Since you connected</h2>{past?.events.length ? <ul className="tyr__ex">{past.events.map((e, i) => <li key={`${e.type}${e.id}${i}`}><b>{e.name ?? words(String(e.id ?? e.type))}</b><small>{EVENT[e.type] ?? words(e.type)}, {day(e.occurred_at)}</small></li>)}</ul> : <p>Nothing has changed between our reads yet.</p>}<p className="tyr__fine">{day(past?.tracked_since) ? `We have been watching since ${day(past?.tracked_since)}. ` : ""}Guild Wars 2 keeps no history of its own, so nothing before that can be recovered.</p></section>
            </div>
          </div>
        </>}
      </div>
    </main>
  );
}