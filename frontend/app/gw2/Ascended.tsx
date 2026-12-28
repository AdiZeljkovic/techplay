"use client";
import { useEffect, useMemo, useState } from "react";
import { useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import { ARMOUR, ascended, coin, CORE, DISCIPLINE, isAsc, slotName, TRINKETS, WEIGHT, type Item } from "./hero";
import { RARITY } from "./rarity";

type Piece = { id: number; name: string; slug: string; icon: string };
type Armour = Record<string, Record<string, Record<string, Piece>>>;
type Mat = { item_id: number | null; currency_id: number | null; name: string; icon: string | null; rarity: string; needed: number; sell: number | null; buy: number | null };
type Bill = { materials: Mat[]; rating: number; gates: { name: string; needed: number }[] };
const nf = (n: number) => n.toLocaleString("en-GB");
const GOAL = "first-ascended-set";

/* Six pieces on a stand. Each one shows what is worn now and turns into the crafted piece that replaces it. Materials come out of one stock, spent once across every piece. */
export function Ascended({ armour }: { armour: Armour }) {
  const { snap, main, setMain, chosen } = useAccount(), h = snap.hero;
  const weight = main?.profession ? WEIGHT[main.profession] : "Heavy", options = Object.keys(armour[weight] ?? {});
  const worn = ["Berserker", "Viper", "Celestial"].find((s) => main && ARMOUR.some((a) => main.gear[a]?.name.startsWith(s)));
  const [stats, setStats] = useState<string | null>(null), [pinned, setPinned] = useState(false), [view, setView] = useState<"missing" | "total" | "owned">("missing"), [all, setAll] = useState(false), [bill, setBill] = useState<Bill | null>(null), [at, setAt] = useState<string | null>(null);
  const pick = stats && options.includes(stats) ? stats : worn && options.includes(worn) ? worn : options[0];
  useEffect(() => { try { setPinned(localStorage.getItem("techplay.gw2.goal") === GOAL); } catch { /* private mode */ } }, []);

  const pieces = useMemo(() => ARMOUR.map((slot) => {
    const w: Item | null = main?.gear[slot] ?? null, target = armour[weight]?.[pick]?.[slot] ?? null;
    return { slot, worn: w, target, state: isAsc(w) ? "done" : !target ? "unavailable" : (h?.stock?.[target.id] ?? 0) > 0 ? "owned" : "craft" };
  }), [main, armour, weight, pick, h]);
  const toCraft = pieces.filter((p) => p.state === "craft"), done = pieces.filter((p) => p.state === "done").length, ids = toCraft.map((p) => p.target!.id).join(",");
  useEffect(() => { setBill(null); if (!ids) return; let live = true; fetch(`/api/gw2/set?ids=${ids}`).then((r) => r.ok ? r.json() : null).then((b) => { if (live) setBill(b); }).catch(() => {}); return () => { live = false; }; }, [ids]);

  /* One stock, spent once */
  const lines = useMemo(() => (bill?.materials ?? []).map((m) => { const owned = Math.min(m.needed, m.item_id ? h?.stock?.[m.item_id] ?? 0 : 0); return { ...m, owned, missing: m.needed - owned }; }), [bill, h]);
  const short = lines.filter((m) => m.missing > 0), buyable = short.filter((m) => m.sell), notSold = short.filter((m) => !m.sell);
  const buyNow = buyable.reduce((n, m) => n + m.missing * (m.sell ?? 0), 0), bid = buyable.reduce((n, m) => n + m.missing * (m.buy ?? m.sell ?? 0), 0);
  const shown = lines.filter((m) => view === "missing" ? m.missing > 0 : view === "owned" ? m.owned > 0 : true), cut = all ? shown : shown.slice(0, 12);

  const trade = DISCIPLINE[weight], rating = bill?.rating ?? 500, crafters = (h?.chars ?? []).flatMap((c) => c.crafting.filter((x) => x.discipline === trade).map((x) => ({ ...x, character: c.name }))).sort((a, b) => b.rating - a.rating);
  const ready = crafters.find((c) => c.active && c.rating >= rating), parked = crafters.find((c) => !c.active && c.rating >= rating), best = crafters[0];
  const owned = pieces.filter((p) => p.state === "owned"), days = Math.max(0, ...(bill?.gates ?? []).map((g) => g.needed));

  const path: { key: string; title: string; body: string; done?: boolean; progress?: number[]; cost?: boolean; list?: string[] }[] = [
    ...(owned.length ? [{ key: "equip", title: owned.length === 1 ? "Equip the piece you already have" : `Equip the ${owned.length} pieces you already have`, body: `Already on the account: ${owned.map((p) => p.target!.name).join(", ")}.` }] : []),
    ...(toCraft.length ? [{ key: "discipline", title: `${trade} at ${rating}`, body: ready ? `${ready.character} can craft them now.` : parked ? `${parked.character} is already at ${parked.rating}. Switch back to ${parked.discipline} at a crafting station.` : best ? `Nobody on the account is there yet. ${best.character} is the closest, at ${best.rating}.` : "Nobody on the account has the discipline yet.", done: !!ready, progress: !ready && !parked ? [best?.rating ?? 0, rating] : undefined }] : []),
    ...(days ? [{ key: "gated", title: "One time-gated craft a day", body: days === 1 ? "Each of these can be crafted once a day, and one of each is all that is missing." : `Each of these can be crafted once a day. At one of each a day, that is ${days} days.`, list: bill!.gates.map((g) => `${g.name} ×${g.needed}`) }] : []),
    ...(buyable.length ? [{ key: "buy", title: "Buy what the trading post sells", body: `${buyable.length} materials. The figure is buying outright; bidding and waiting is cheaper.`, cost: true }] : []),
    ...(notSold.length ? [{ key: "gather", title: "Gather what nobody sells", body: "Vendors, currencies or drops. There is no gold figure for these.", list: notSold.slice(0, 6).map((m) => `${m.name} ×${nf(m.missing)}`) }] : []),
    ...(toCraft.length ? [{ key: "craft", title: toCraft.length === 1 ? `Craft the ${slotName(toCraft[0].slot).toLowerCase()}` : `Craft the ${toCraft.length} pieces`, body: `${toCraft.map((p) => p.target!.name).join(", ")}.`, progress: [done, 6] }] : []),
  ];

  const pin = () => { const n = !pinned; setPinned(n); try { if (n) localStorage.setItem("techplay.gw2.goal", GOAL); else localStorage.removeItem("techplay.gw2.goal"); } catch { /* private mode */ } };
  const title = !main ? "Your ascended armour" : done === 6 ? `${main.name}'s armour is all ascended` : `Finish ${main.name}'s ascended armour`;

  return (
    <main id="main" className="tyr">
      <Banner art="ascended" on="Hero" hero="Ascended" title={title} line={main ? (done === 6 ? `All six pieces are ascended or better. ${ascended(main)} of ${CORE.length} core slots counting trinkets and the back item.` : `${done} of 6 pieces are ascended. Planning the rest in ${pick}, ${weight.toLowerCase()} armour.`) : "The set is read off your own characters, and no character has been read."} />
      <div className="wrap tyr__next">
        <SampleNote />
        {!main ? <p className="tyr__none">Your key needs the characters and builds permissions.</p> : (
          <>
            <div className="tyr__find tyr__find3">
              {(h?.chars.length ?? 0) > 1 && <label><span>Character</span><select value={chosen ?? main.name} onChange={(e) => { setMain(e.target.value); setStats(null); }}>{h!.chars.map((c) => <option key={c.name} value={c.name}>{c.name}, {c.profession}, {ARMOUR.filter((a) => isAsc(c.gear[a])).length} of 6</option>)}</select></label>}
              <label><span>Stats</span><select value={pick} onChange={(e) => setStats(e.target.value)}>{options.map((s) => <option key={s} value={s}>{s === worn ? `${s} (what you wear)` : s}</option>)}</select></label>
              <button type="button" className="tyr__sk" aria-pressed={pinned} onClick={pin}>{pinned ? "Your pinned goal" : "Pin this goal"}</button>
            </div>

            <ol className="tyr__stand">
              {pieces.map((p) => {
                const on = at === p.slot, show = p.state === "done" ? p.worn : p.target ?? p.worn;
                return (
                  <li key={p.slot} className={`is-${p.state}`}>
                    <button type="button" aria-expanded={on} onClick={() => setAt(on ? null : p.slot)}>
                      <span className="tyr__pc" style={{ ["--q" as string]: RARITY[p.state === "done" ? p.worn!.rarity : "Ascended"] }}>{show?.icon ? <img src={show.icon} alt="" width={72} height={72} /> : <i />}</span>
                      <b>{p.slot}</b>
                      <small>{p.state === "done" ? "Ascended" : p.state === "craft" ? "To craft" : p.state === "owned" ? "In your account, equip it" : "No crafted piece in these stats"}</small>
                    </button>
                    {on && <div className="tyr__pd"><p>{show?.name ?? "Nothing equipped"}</p>{p.state !== "done" && p.worn && <p>Now: <span style={{ color: RARITY[p.worn.rarity] }}>{p.worn.name}</span></p>}{p.state === "craft" && <><a href={`/gw2/database/crafting/${p.target!.id}-${p.target!.slug}`}>See the recipe</a> <a href={`/gw2/planner?item=${p.target!.id}`}>Plan it</a></>}</div>}
                  </li>
                );
              })}
            </ol>

            <section className="tyr__oth" aria-labelledby="tyr-oth">
              <h2 id="tyr-oth" className="tyr__h">Trinkets and the back item</h2>
              <p className="tyr__fine">Ascended too, not crafted. {ascended(main)} of {CORE.length} core slots.</p>
              <ul className="tyr__win2">{TRINKETS.map((s) => { const i = main.gear[s]; return <li key={s}>{i?.icon ? <img src={i.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}<div><small>{slotName(s)}</small><b style={{ color: i ? RARITY[i.rarity] : undefined }}>{i?.name ?? "Nothing equipped"}</b></div></li>; })}</ul>
            </section>

            {toCraft.length > 0 && (
              <section aria-labelledby="tyr-mt">
                <div className="tyr__mh"><h2 id="tyr-mt" className="tyr__h">Materials</h2>
                  <ul className="tyr__regs">{([["missing", "Still needed", short.length], ["total", "Total", lines.length], ["owned", "Already yours", lines.filter((m) => m.owned).length]] as const).map(([k, l, n]) => <li key={k}><button type="button" aria-pressed={view === k} onClick={() => { setView(k); setAll(false); }}>{l} {n}</button></li>)}</ul>
                </div>
                <p className="tyr__fine">For the pieces still to craft. {h?.stock ? "Bank, material storage and every character's bags, counted once." : "Your key has no inventories permission, so nothing is counted as yours."}</p>
                {!bill ? <p className="tyr__none" role="status">Reading the recipes</p> : shown.length === 0 ? <p className="tyr__none">{view === "owned" ? "None of it is on your account yet." : "Nothing left to get."}</p> : (
                  <ul className="tyr__mg">{cut.map((m) => <li key={`${m.item_id}-${m.currency_id}`}>{m.icon ? <img src={m.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}<div><b style={{ color: RARITY[m.rarity] }}>{m.name}</b><i><u style={{ width: `${m.owned / m.needed * 100}%` }} /></i><small>{m.currency_id === 1 ? `${coin(m.owned)} / ${coin(m.needed)}` : `${nf(m.owned)} / ${nf(m.needed)}`}</small></div></li>)}</ul>
                )}
                {shown.length > 12 && <button type="button" className="tyr__sk tyr__moreb" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${shown.length}`}</button>}
                {bill && <div className="tyr__coin tyr__coin2"><dl><div><dt>What is missing costs</dt><dd>{coin(buyNow)}</dd></div><div><dt>Bidding and waiting</dt><dd>{coin(bid)}</dd></div></dl><p className="tyr__fine">{notSold.length > 0 && `${notSold.length} ${notSold.length === 1 ? "thing" : "things"} nobody sells are not in it. `}Trading post prices are read overnight.</p></div>}
              </section>
            )}

            {path.length > 0 && (
              <section aria-labelledby="tyr-way">
                <h2 id="tyr-way" className="tyr__h">The way there</h2>
                <p className="tyr__fine">Built from your plan, in order. A step that does not apply to you is not here.</p>
                <ol className="tyr__way">{path.map((s, i) => <li key={s.key} className={s.done ? "is-done" : ""}><i aria-hidden="true">{s.done ? "✓" : i + 1}</i><div><h3>{s.title}</h3><p>{s.body}</p>{s.cost && <p className="tyr__wc"><b>{coin(buyNow)}</b> or {coin(bid)} bidding</p>}{s.list && <ul>{s.list.map((l) => <li key={l}>{l}</li>)}</ul>}{s.progress && <div className="tyr__bar2"><span>{s.progress[0]} of {s.progress[1]}</span><i><u style={{ width: `${s.progress[0] / s.progress[1] * 100}%` }} /></i></div>}</div></li>)}</ol>
              </section>
            )}

            <div className="tyr__cols">
              <section className="tyr__sec"><h2>Why this matters</h2><p>Ascended is the last gear tier, and for most of the game it barely matters. Here is when it does.</p><p className="tyr__lk"><a href="/gw2/goals/first-ascended-set">Read: Your first ascended set</a></p></section>
              <section className="tyr__sec"><h2>Weekly progress</h2>{h?.weeks ? <><p className="tyr__sub">Pieces that turned ascended, by game week</p><ul className="tyr__wk" aria-label={`Pieces per week: ${h.weeks.map((w) => w[0]).join(", ")}`}>{h.weeks.map((w, i) => <li key={i} style={{ ["--h" as string]: `${w[0] * 30 + 4}px` }}><b>{w[0]}</b></li>)}</ul></> : <p>The game keeps no date on gear. The live tool counts this between its own reads, so nothing can be shown from a key alone.</p>}</section>
              <section className="tyr__sec"><h2>Related goals</h2><ul className="tyr__ex"><li><a href="/gw2/fractals"><b>Get further in fractals</b></a><small>Agony Resistance on {main.name}: {main.agony} of 150</small></li><li><a href="/gw2/database/masteries"><b>Spend my mastery points</b></a><small>{snap.regions.reduce((n, r) => n + r.earned - r.spent, 0)} points unspent</small></li><li><a href="/gw2/content"><b>Start raiding</b></a><small>{h?.raids?.length ?? 0} raid encounters cleared this week</small></li></ul></section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
