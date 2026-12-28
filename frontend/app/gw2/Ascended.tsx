"use client";
import { useState } from "react";
import { refresh, say, send, why } from "@/lib/client";
import { CharacterPick, Gate, Notice, useAccount, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { Banner } from "./Frame";
import { coin, day, nf, slotName } from "./hero";
import { RARITY } from "./rarity";
import type { Gw2Ascended, PlanLine } from "./types";

const GOAL = "first-ascended-set", LEFT = 6, STATE = { done: "Ascended", craft: "To craft", owned: "In your account, equip it", choose: "Choose a weight first", unavailable: "No crafted piece in these stats" };
const amount = (m: PlanLine, n: number) => m.currency_id === 1 ? coin(n) : nf(n);

/* Six pieces on a stand. Each one shows what is worn now and turns into the crafted piece that replaces it. The server takes the materials out of one stock, spent once across every piece. */
export function Ascended() {
  const { conn } = useAccount();
  const [stats, setStats] = useState(""), [weight, setWeight] = useState(""), [view, setView] = useState<"missing" | "total" | "owned">("missing"), [all, setAll] = useState(false), [at, setAt] = useState<string | null>(null), [pinning, setPinning] = useState(false);
  const ask = [stats && `stats=${encodeURIComponent(stats)}`, weight && `weight=${weight}`].filter(Boolean).join("&");
  const q = useGw2<Gw2Ascended>(`/gw2/ascended${ask ? `?${ask}` : ""}`, { keep: true }), a = q.data;

  const pinned = a ? a.pinned !== pinning : false;
  const pin = async () => {
    if (!a || pinning) return; setPinning(true);
    try { await send(a.pinned ? `/gw2/pins/${GOAL}` : "/gw2/pins", a.pinned ? { method: "DELETE" } : { method: "POST", body: { goal: GOAL } }); await refresh("/gw2/"); } catch (e) { say(why(e), "bad"); } finally { setPinning(false); }
  };

  const lines = a?.materials ?? [], shown = lines.filter((m) => view === "missing" ? m.missing > 0 : view === "owned" ? m.owned > 0 : true), cut = all ? shown : shown.slice(0, 12), counted = !!conn?.last_full_sync_at && conn.permissions.includes("inventories");
  const notSold = (a?.prices?.not_tradable.length ?? 0) + (a?.prices?.currencies?.length ?? 0), weeks = a?.progress.weeks ?? [], top = Math.max(1, ...weeks.map((w) => w.pieces)), trinkets = a?.others ?? [];
  const title = !a ? "Your ascended armour" : a.done === a.total ? `${a.character.name}'s armour is all ascended` : `Finish ${a.character.name}'s ascended armour`;
  const line = !a ? "The set is read off your own characters, piece by piece." : a.done === a.total ? `All ${a.total} pieces are ascended or better. ${a.core.done} of ${a.core.total} core slots counting trinkets and the back item.` : `${a.done} of ${a.total} pieces are ascended.${a.stats ? ` Planning the rest in ${a.stats}${a.weight ? `, ${a.weight.toLowerCase()} armour` : ""}.` : ""}`;

  return (
    <main id="main" className="tyr">
      <Banner art="ascended" on="Hero" hero="Ascended" title={title} line={line} />
      {a && <TopAd />}
      <div className="wrap tyr__next">
        {!a ? <Gate q={q} what="Your character's ascended armour: which pieces are done, what the rest take out of everything you already own, and the way there." needs="characters" /> : (
          <>
            <Notice />
            <div className="tyr__find tyr__find3">
              {a.characters.length > 1 && <CharacterPick list={a.characters} current={a.character.name} label="Character" line={(c) => `${c.name}, ${c.profession ?? "unknown profession"}, ${c.armour_done} of ${a.total}`} />}
              {!a.weight_known && <label><span>Armour weight</span><select value={weight || a.weight || ""} onChange={(e) => setWeight(e.target.value)}><option value="">Choose one</option>{["Heavy", "Medium", "Light"].map((w) => <option key={w}>{w}</option>)}</select></label>}
              {a.stat_options.length > 0 && <label><span>Stats</span><select value={stats || a.stats || ""} onChange={(e) => setStats(e.target.value)}>{!a.stats && <option value="">Choose some</option>}{a.stat_options.map((s) => <option key={s} value={s}>{s === a.stats_worn ? `${s} (what you wear)` : s}</option>)}</select></label>}
              <button type="button" className="tyr__sk" aria-pressed={pinned} disabled={pinning} onClick={() => void pin()}>{pinned ? "Your pinned goal" : "Pin this goal"}</button>
            </div>
            {q.error && <p className="tyr__err" role="alert">{q.error.message}</p>}

            <ol className="tyr__stand" aria-busy={q.asking}>
              {a.pieces.map((p) => {
                const on = at === p.slot, show = p.state === "done" ? p.worn : p.target ?? p.worn;
                return (
                  <li key={p.slot} className={`is-${p.state === "choose" ? "unavailable" : p.state}`}>
                    <button type="button" aria-expanded={on} onClick={() => setAt(on ? null : p.slot)}>
                      <span className="tyr__pc" style={{ ["--q" as string]: RARITY[p.state === "done" ? p.worn?.rarity ?? "Ascended" : "Ascended"] }}>{show?.icon ? <img src={show.icon} alt="" width={72} height={72} /> : <i />}</span>
                      <b>{p.slot}</b>
                      <small>{STATE[p.state]}</small>
                    </button>
                    {on && <div className="tyr__pd"><p>{show?.name ?? "Nothing equipped"}</p>{p.state !== "done" && p.worn && <p>Now: <span style={{ color: RARITY[p.worn.rarity ?? ""] }}>{p.worn.name}</span></p>}{p.state === "craft" && p.target && <><a href={`/gw2/database/crafting/${p.target.item_id}`}>See the recipe</a> <a href={`/gw2/planner?item=${p.target.item_id}`}>Plan it</a></>}</div>}
                  </li>
                );
              })}
            </ol>

            <section className="tyr__oth" aria-labelledby="tyr-oth">
              <h2 id="tyr-oth" className="tyr__h">Trinkets and the back item</h2>
              <p className="tyr__fine">Ascended too, not crafted. {a.core.done} of {a.core.total} core slots.</p>
              <ul className="tyr__win2">{trinkets.map(({ slot, worn: i }) => <li key={slot}>{i?.icon ? <img src={i.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}<div><small>{slotName(slot)}</small><b style={{ color: i ? RARITY[i.rarity ?? ""] : undefined }}>{i?.name ?? "Nothing equipped"}</b></div></li>)}</ul>
            </section>

            {lines.length > 0 && (
              <section aria-labelledby="tyr-mt">
                <div className="tyr__mh"><h2 id="tyr-mt" className="tyr__h">Materials</h2>
                  <ul className="tyr__regs">{([["missing", "Still needed", lines.filter((m) => m.missing > 0).length], ["total", "Total", lines.length], ["owned", "Already yours", lines.filter((m) => m.owned > 0).length]] as const).filter(([k]) => counted || k === "missing").map(([k, l, n]) => <li key={k}><button type="button" aria-pressed={view === k} onClick={() => { setView(k); setAll(false); }}>{l} {n}</button></li>)}</ul>
                </div>
                <p className="tyr__fine">For the pieces still to craft. {counted ? "Bank, material storage and every character's bags, counted once." : "We have not read what you own, so nothing is taken off. That needs the inventories permission and a full read."}</p>
                {shown.length === 0 ? <p className="tyr__none">{view === "owned" ? "None of it is on your account yet." : "Nothing left to get."}</p> : (
                  <ul className="tyr__mg">{cut.map((m) => <li key={`${m.item_id}-${m.currency_id ?? ""}`}>{m.icon ? <img src={m.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}<div><b style={{ color: RARITY[m.rarity ?? ""] }}>{m.name ?? `Item ${m.item_id}`}</b>{counted ? <><i><u style={{ width: `${Math.min(100, m.owned / Math.max(1, m.needed) * 100)}%` }} /></i><small>{amount(m, m.owned)} / {amount(m, m.needed)}</small></> : <small>{amount(m, m.needed)} needed</small>}</div></li>)}</ul>
                )}
                {shown.length > 12 && <button type="button" className="tyr__sk tyr__moreb" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${shown.length}`}</button>}
                {a.prices && <div className="tyr__coin tyr__coin2"><dl><div><dt>What is missing costs</dt><dd>{coin(a.prices.buy_now)}</dd></div><div><dt>Bidding and waiting</dt><dd>{coin(a.prices.bid_and_wait)}</dd></div></dl><p className="tyr__fine">{notSold > 0 && `${notSold} ${notSold === 1 ? "thing" : "things"} nobody sells are not in it. `}Trading post prices are read overnight{day(a.prices.observed_at) ? `, last on ${day(a.prices.observed_at)}` : ""}.</p></div>}
              </section>
            )}

            {a.path.length > 0 && (
              <section aria-labelledby="tyr-way">
                <h2 id="tyr-way" className="tyr__h">The way there</h2>
                <p className="tyr__fine">Built from your plan, in order. A step that does not apply to you is not here.</p>
                <ol className="tyr__way">{a.path.map((s, i) => <li key={s.key} className={s.state === "done" ? "is-done" : ""}><i aria-hidden="true">{s.state === "done" ? "✓" : i + 1}</i><div><h3>{s.title}</h3><p>{s.body}</p>
                  {s.cost && <p className="tyr__wc"><b>{coin(s.cost.buy_now)}</b> or {coin(s.cost.bid_and_wait)} bidding</p>}
                  {!!s.items?.length && <ul>{s.items.slice(0, LEFT).map((x, n) => <li key={x.name ?? n}>{x.wiki ? <a href={x.wiki.url} target="_blank" rel="noopener noreferrer">{x.name}</a> : x.name}{x.missing ? ` ×${nf(x.missing)}` : ""}{x.done_today === true ? ", done today" : x.done_today === false ? ", still open today" : ""}</li>)}{s.items.length > LEFT && <li>and {s.items.length - LEFT} more</li>}</ul>}
                  {s.progress && <div className="tyr__bar2"><span>{s.progress.current} of {s.progress.target}</span><i><u style={{ width: `${Math.min(100, s.progress.current / Math.max(1, s.progress.target) * 100)}%` }} /></i></div>}</div></li>)}</ol>
              </section>
            )}

            <div className="tyr__cols">
              {a.guide && <section className="tyr__sec"><h2>Why this matters</h2>{a.guide.standfirst && <p>{a.guide.standfirst}</p>}<p className="tyr__lk"><a href={a.guide.href}>{a.guide.title}</a></p></section>}
              <section className="tyr__sec"><h2>Weekly progress</h2><p className="tyr__sub">Pieces that turned ascended, by game week</p><ul className="tyr__wk" aria-label={`Pieces per week: ${weeks.map((w) => w.pieces).join(", ")}`}>{weeks.map((w) => <li key={w.starts_at} title={`Week of ${day(w.starts_at)}`} style={{ ["--h" as string]: `${Math.round(w.pieces / top * 90) + 4}px` }}><b>{w.pieces}</b></li>)}</ul><p className="tyr__fine">The game keeps no date on gear, so this counts what changed between our reads.</p></section>
              {a.related.length > 0 && <section className="tyr__sec"><h2>Related goals</h2><ul className="tyr__ex">{a.related.map((r) => <li key={r.slug}><a href={r.href}><b>{r.title}</b></a><small>{r.label}{r.current !== null && r.target !== null ? `: ${nf(r.current)} of ${nf(r.target)}` : ""}</small></li>)}</ul></section>}
            </div>
            <RailAd />
          </>
        )}
      </div>
    </main>
  );
}