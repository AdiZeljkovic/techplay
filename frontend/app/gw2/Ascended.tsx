"use client";
import { useState } from "react";
import { refresh, say, send, why } from "@/lib/client";
import { CharacterPick, Gate, Notice, useAccount, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Bar, Out, Pic, Weeks } from "./Bits";
import { Page } from "./Frame";
import { coin, day, nf, slotName } from "./hero";
import { RARITY } from "./rarity";
import type { Gw2Ascended, PlanLine } from "./types";

const GOAL = "first-ascended-set", LEFT = 6, STATE = { done: "Ascended", craft: "To craft", owned: "Yours, equip it", choose: "Choose a weight first", unavailable: "Not crafted in these stats" };
const amount = (m: PlanLine, n: number) => m.currency_id === 1 ? coin(n) : nf(n);

/* Six pieces on a stand. Each one shows what is worn now and turns into the crafted piece that replaces it. The server takes the materials out of one stock, spent once across every piece. */
export function Ascended() {
  const { conn } = useAccount();
  const [stats, setStats] = useState(""), [weight, setWeight] = useState(""), [view, setView] = useState<"missing" | "total" | "owned">("missing"), [all, setAll] = useState(false), [pinning, setPinning] = useState(false);
  const ask = [stats && `stats=${encodeURIComponent(stats)}`, weight && `weight=${weight}`].filter(Boolean).join("&");
  const q = useGw2<Gw2Ascended>(`/gw2/ascended${ask ? `?${ask}` : ""}`, { keep: true }), a = q.data;

  const pinned = a ? a.pinned !== pinning : false;
  const pin = async () => {
    if (!a || pinning) return; setPinning(true);
    try { await send(a.pinned ? `/gw2/pins/${GOAL}` : "/gw2/pins", a.pinned ? { method: "DELETE" } : { method: "POST", body: { goal: GOAL } }); await refresh("/gw2/"); } catch (e) { say(why(e), "bad"); } finally { setPinning(false); }
  };

  const lines = a?.materials ?? [], shown = lines.filter((m) => view === "missing" ? m.missing > 0 : view === "owned" ? m.owned > 0 : true), cut = all ? shown : shown.slice(0, 12), counted = !!conn?.last_full_sync_at && conn.permissions.includes("inventories");
  const notSold = (a?.prices?.not_tradable.length ?? 0) + (a?.prices?.currencies?.length ?? 0), whole = !!a && a.done === a.total;
  const line = !a ? "The set is read off your own characters, piece by piece." : whole ? `All ${a.total} pieces are ascended or better. ${a.core.done} of ${a.core.total} core slots counting trinkets and the back item.` : `${a.done} of ${a.total} pieces are ascended.${a.stats ? ` Planning the rest in ${a.stats}${a.weight ? `, ${a.weight.toLowerCase()} armour` : ""}.` : ""}`;

  return (
    <Page art="ascended" on="Hero" hero="Ascended" ad={!!a} title={!a ? "Your ascended armour" : whole ? `${a.character.name}'s armour is all ascended` : `Finish ${a.character.name}'s ascended armour`} line={line}
      side={a && <div className="gw__set">
        {a.characters.length > 1 && <CharacterPick list={a.characters} current={a.character.name} label="Character" line={(c) => `${c.name}, ${c.profession ?? "unknown profession"}, ${c.armour_done} of ${a.total}`} />}
        {!a.weight_known && <label><span>Armour weight</span><select value={weight || a.weight || ""} onChange={(e) => setWeight(e.target.value)}><option value="">Choose one</option>{["Heavy", "Medium", "Light"].map((w) => <option key={w}>{w}</option>)}</select></label>}
        {a.stat_options.length > 0 && <label><span>Stats</span><select value={stats || a.stats || ""} onChange={(e) => setStats(e.target.value)}>{!a.stats && <option value="">Choose some</option>}{a.stat_options.map((s) => <option key={s} value={s}>{s === a.stats_worn ? `${s} (what you wear)` : s}</option>)}</select></label>}
        <button type="button" className="tyr__sk" aria-pressed={pinned} disabled={pinning} onClick={() => void pin()}>{pinned ? "Your goal. Take it off" : "Make this my goal"}</button>
      </div>}>
      {!a ? <Gate q={q} what="Your character's ascended armour: which pieces are done, what the rest take out of everything you already own, and the way there." needs="characters" /> : <>
        <Notice />
        {q.error && <p className="tyr__err" role="alert">{q.error.message}</p>}
        <div className="gw__g" aria-busy={q.asking}>
          <ol className="stand" aria-label="Armour">
            {a.pieces.map((p) => {
              const show = p.state === "done" ? p.worn : p.target ?? p.worn;
              return (
                <li key={p.slot} className={`pl is-${p.state === "choose" ? "unavailable" : p.state}`} style={{ ["--q" as string]: RARITY[p.state === "done" ? p.worn?.rarity ?? "Ascended" : "Ascended"] }}>
                  <span className="wear__p">{show?.icon ? <img src={show.icon} alt="" width={72} height={72} /> : null}</span>
                  <small>{p.slot}</small><b>{show?.name ?? "Nothing equipped"}</b>
                  <em>{STATE[p.state]}</em>
                  {p.state !== "done" && p.worn && show !== p.worn && <p>Now <span style={{ color: RARITY[p.worn.rarity ?? ""] }}>{p.worn.name}</span></p>}
                  {p.state === "craft" && p.target && <p className="stand__l"><a href={`/gw2/database/crafting/${p.target.item_id}`}>Recipe</a><a href={`/gw2/planner?item=${p.target.item_id}`}>Plan it</a></p>}
                </li>
              );
            })}
          </ol>

          {lines.length > 0 && (
            <section className="pl c8" aria-labelledby="tyr-mt">
              <div className="pl__h"><h2 id="tyr-mt">Materials</h2>
                <ul className="chs">{([["missing", "Still needed", lines.filter((m) => m.missing > 0).length], ["total", "Total", lines.length], ["owned", "Already yours", lines.filter((m) => m.owned > 0).length]] as const).filter(([k]) => counted || k === "missing").map(([k, l, n]) => <li key={k}><button type="button" aria-pressed={view === k} onClick={() => { setView(k); setAll(false); }}>{l} {n}</button></li>)}</ul>
              </div>
              <p className="tyr__fine">For the pieces still to craft. {counted ? "Bank, material storage and every character's bags, counted once." : "We have not read what you own, so nothing is taken off. That needs the inventories permission and a full read."}</p>
              {shown.length === 0 ? <p>{view === "owned" ? "None of it is on your account yet." : "Nothing left to get."}</p> : (
                <ul className="ls ls--2">{cut.map((m) => <li key={`${m.item_id}-${m.currency_id ?? ""}`}><Pic src={m.icon} /><div><b style={{ color: RARITY[m.rarity ?? ""] }}>{m.name ?? `Item ${m.item_id}`}</b>{counted && <Bar a={m.owned} b={m.needed} />}<small>{counted ? `${amount(m, m.owned)} of ${amount(m, m.needed)}` : `${amount(m, m.needed)} needed`}</small></div><em>{counted ? m.missing > 0 ? amount(m, m.missing) : "Done" : ""}</em></li>)}</ul>
              )}
              {shown.length > 12 && <button type="button" className="tyr__sk" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${shown.length}`}</button>}
            </section>
          )}
          <div className={`gw__col ${lines.length > 0 ? "c4" : ""}`}>
            {a.prices && lines.length > 0 && <section className="pl"><h2>What is missing costs</h2><dl className="coin"><div><dt>Buy it now</dt><dd>{coin(a.prices.buy_now)}</dd></div><div><dt>Bid and wait</dt><dd>{coin(a.prices.bid_and_wait)}</dd></div></dl><p className="tyr__fine">{notSold > 0 && `${notSold} ${notSold === 1 ? "thing" : "things"} nobody sells are not in it. `}Trading post prices are read overnight{day(a.prices.observed_at) ? `, last on ${day(a.prices.observed_at)}` : ""}.</p></section>}
            <section className="pl" aria-labelledby="tyr-oth">
              <h2 id="tyr-oth">Trinkets and back item</h2>
              <p className="tyr__fine">Ascended too, not crafted. {a.core.done} of {a.core.total} core slots.</p>
              <ul className="ls">{a.others.map(({ slot, worn: i }) => <li key={slot}><Pic src={i?.icon} /><div><b style={{ color: i ? RARITY[i.rarity ?? ""] : undefined }}>{i ? <Out w={i.wiki}>{i.name}</Out> : "Nothing equipped"}</b><small>{slotName(slot)}</small></div></li>)}</ul>
            </section>
          </div>

          {a.path.length > 0 && (
            <section className="pl" aria-labelledby="tyr-way">
              <div className="pl__h"><h2 id="tyr-way">The way there</h2><p>Built from your plan, in order. A step that does not apply to you is not here.</p></div>
              <ol className="way">{a.path.map((s, i) => <li key={s.key} className={s.state === "done" ? "is-done" : ""}><i aria-hidden="true">{s.state === "done" ? "✓" : i + 1}</i><div><h3>{s.title}{s.state === "done" && <span className="tyr__sr"> (done)</span>}</h3><p>{s.body}</p>
                {s.cost && <p><b>{coin(s.cost.buy_now)}</b> or {coin(s.cost.bid_and_wait)} bidding</p>}
                {!!s.items?.length && <ul>{s.items.slice(0, LEFT).map((x, n) => <li key={x.name ?? n}><Out w={x.wiki}>{x.name}</Out>{x.missing ? ` ×${nf(x.missing)}` : ""}{x.done_today === true ? ", done today" : x.done_today === false ? ", still open today" : ""}</li>)}{s.items.length > LEFT && <li>and {s.items.length - LEFT} more</li>}</ul>}
                {s.progress && <div className="brl"><span>{s.progress.current} of {s.progress.target}</span><Bar a={s.progress.current} b={s.progress.target} /></div>}</div></li>)}</ol>
            </section>
          )}

          <section className="pl c4"><h2>Weekly progress</h2><p className="tyr__fine">Pieces that turned ascended, by game week</p><Weeks what="Pieces" list={a.progress.weeks.map((w) => ({ starts_at: w.starts_at, n: w.pieces }))} /><p className="tyr__fine">The game keeps no date on gear, so this counts what changed between our reads.</p></section>
          {a.related.length > 0 && <section className="pl c4"><h2>Related goals</h2><ul className="ls ls--n">{a.related.map((r) => <li key={r.slug}><div><b><a href={r.href}>{r.title}</a></b><small>{r.label}</small></div>{r.current !== null && r.target !== null && <em>{nf(r.current)} / {nf(r.target)}</em>}</li>)}</ul></section>}
          {a.guide && <section className="pl c4"><h2>Why this matters</h2>{a.guide.standfirst && <p>{a.guide.standfirst}</p>}<p className="tyr__lk"><a href={a.guide.href}>{a.guide.title}</a></p></section>}
        </div>
        <RailAd />
      </>}
    </Page>
  );
}
