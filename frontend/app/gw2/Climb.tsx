"use client";
import { useMemo, useState } from "react";
import { useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import type { Expansion } from "./insights";

const ORDER = ["Central Tyria", "Heart of Thorns", "Path of Fire", "Icebrood Saga", "End of Dragons", "Secrets of the Obscure", "Janthir Wilds", "Visions of Eternity"];
const nf = (n: number) => n.toLocaleString("en-GB");
const wiki = (n: string) => `https://wiki.guildwars2.com/index.php?title=Special%3ASearch&search=${encodeURIComponent(n)}&go=Go`;

/* The account's masteries, region by region: how far each one is, what the points already earned buy, where the next ones are,
   and the achievements closest to done. Every cost is the game's own catalogue; the progress is the account's (or the sample's). */
export function Climb({ atlas }: { atlas: Expansion[] }) {
  const { snap } = useAccount();
  const mine = useMemo(() => (snap.unlocked ? new Set(snap.unlocked) : null), [snap.unlocked]);
  const rows = useMemo(() => ORDER.flatMap((name) => {
    const tracks = snap.tracks.filter((t) => t.region === name);
    if (!tracks.length) return [];
    const total = tracks.reduce((n, t) => n + t.costs.reduce((a, b) => a + b, 0), 0), paid = tracks.reduce((n, t) => n + t.costs.slice(0, t.paid).reduce((a, b) => a + b, 0), 0);
    const r = snap.regions.find((x) => x.region === name), earned = r?.earned ?? null, spent = r?.spent ?? paid, spare = earned !== null ? Math.max(0, earned - spent) : 0;
    const maps = (atlas.find((a) => a.label === name)?.maps ?? []).map((m) => ({ ...m, open: mine ? m.ids.filter((i) => !mine.has(i)).length : m.total })).filter((m) => m.open > 0).sort((a, b) => b.open - a.open);
    const nearly = snap.nearly.filter((w) => w.region === name);
    const next = tracks.filter((t) => t.paid < t.costs.length).map((t) => ({ t, cost: t.costs[t.paid], tier: t.paid + 1, name: t.names[t.paid], icon: t.icons[t.paid] })).sort((a, b) => a.cost - b.cost || a.t.id - b.t.id);
    return [{ name, total, spent, earned, spare, maps, nearly, next, done: tracks.length - next.length, tracks: tracks.length }];
  }), [snap, atlas, mine]);
  /* Open on the region with the most still to earn among those where we can name somewhere to earn it, as the live tracker does */
  const first = useMemo(() => { const can = rows.filter((r) => r.maps.length || r.nearly.length); return (can.length ? can : rows).reduce((best, r) => (r.total - r.spent > best.total - best.spent ? r : best), (can.length ? can : rows)[0])?.name; }, [rows]);
  const [pick, setPick] = useState<string | null>(null), on = rows.find((r) => r.name === (pick ?? first)) ?? rows[0];
  const wins = [...snap.nearly].sort((a, b) => Number(!!b.region) - Number(!!a.region) || (b.current / b.max) - (a.current / a.max)).slice(0, 6);
  const you = snap.source === "key" ? "you" : "this account";

  return (
    <main id="main" className="tyr">
      <Banner art="masteries" on="Hero" hero="Masteries" title="Masteries and easy wins" line="Where each region's next points are, what the unspent ones already buy, and what is closest to done. Points are locked to the region that earned them." />
      <div className="wrap tyr__next">
        <SampleNote />
        {!on ? <p className="tyr__none" role="status">The mastery catalogue did not load.</p> : (
          <>
            <ul className="tyr__regs" aria-label="Region">{rows.map((r) => <li key={r.name}><button type="button" aria-pressed={r === on} onClick={() => setPick(r.name)}>{r.name}</button></li>)}</ul>
            <section className="cmb__hd" aria-labelledby="cmb-h">
              <h2 id="cmb-h">{on.name}</h2>
              <p className="cmb__pct"><b>{Math.round((on.spent / Math.max(1, on.total)) * 100)}%</b><span>{nf(on.spent)} of {nf(on.total)} mastery points spent, {on.done} of {on.tracks} tracks finished</span></p>
              <i className="cmb__bar"><u style={{ width: `${(on.spent / Math.max(1, on.total)) * 100}%` }} /></i>
              <ul className="tyr__facts">
                <li><b>{on.earned !== null ? nf(on.spare) : "?"}</b><span>{on.earned !== null ? "unspent points, only for this region" : "unspent points, which the account did not report"}</span></li>
                <li><b>{nf(on.maps.reduce((n, m) => n + m.open, 0))}</b><span>insights still on the maps{mine ? ` for ${you}` : ""}</span></li>
                <li><b>{on.nearly.length}</b><span>nearly finished achievements that pay a point here</span></li>
              </ul>
            </section>
            <div className="tyr__two">
              <section aria-labelledby="cmb-buy">
                <h2 id="cmb-buy" className="tyr__h">What the points buy</h2>
                <p className="tyr__fine">The next tier on every track not finished, cheapest first. A tier needs its experience filled as well as the points.</p>
                {on.next.length === 0 ? <p className="tyr__none">Every {on.name} track is finished.</p> : (
                  <ul className="cmb__buy">{on.next.map((n) => { const short = n.cost - on.spare; return (
                    <li key={n.t.id} className={on.earned !== null && short <= 0 ? "is-ok" : ""}>
                      {n.icon ? <img src={n.icon} alt="" width={44} height={44} loading="lazy" /> : <span />}
                      <div><b>{n.name}</b><small>{n.t.name}, tier {n.tier} of {n.t.costs.length}</small></div>
                      <em><b>{n.cost} {n.cost === 1 ? "point" : "points"}</b><small>{on.earned === null ? "" : short <= 0 ? "Within reach now" : `${short} more to earn`}</small></em>
                    </li>
                  ); })}</ul>
                )}
              </section>
              <section aria-labelledby="cmb-where">
                <h2 id="cmb-where" className="tyr__h">Where the next points are</h2>
                <p className="tyr__fine">Insights still on {on.name} maps{mine ? ` for ${you}` : ""}, most first. Each opens in the atlas with its waypoint codes.</p>
                {on.maps.length === 0 ? <p className="tyr__none">{mine ? "Every insight here is collected." : "No insights on these maps."}</p> : (
                  <ul className="tyr__pr">{on.maps.slice(0, 8).map((m) => <li key={m.id}><span><a href={`/gw2/database/insights/${m.id}-${m.slug}`}>{m.name}</a><small>{m.open} of {m.total} left</small></span><b>{m.total - m.open} / {m.total}</b><i><u style={{ width: `${((m.total - m.open) / Math.max(1, m.total)) * 100}%` }} /></i></li>)}</ul>
                )}
                <p className="tyr__lk"><a href="/gw2">Plan an evening around them</a><a href="/gw2/database/masteries">Every tier in the catalogue</a></p>
              </section>
            </div>
          </>
        )}
        <section aria-labelledby="cmb-win" className="cmb__win">
          <h2 id="cmb-win" className="tyr__h">Easy wins</h2>
          <p className="tyr__fine">Across the whole account, not just {on?.name ?? "this region"}: achievements most of the way done, the ones that pay a mastery point first.</p>
          {wins.length === 0 ? <p className="tyr__none">Nothing is close to finishing right now.</p> : (
            <ul className="tyr__cl">{wins.map((w) => { const left = (w.steps ?? []).filter((t, i) => t && !w.done.includes(i)); return (
              <li key={w.id}><div className="tyr__clh"><img src={w.icon ?? "/gw2/achievements.webp"} alt="" width={48} height={48} loading="lazy" /><div><a href={wiki(w.name)} target="_blank" rel="noopener noreferrer">{w.name}</a>{w.requirement && <small>{w.requirement}</small>}</div></div>
                {left.length > 0 && <ul className="tyr__left">{left.slice(0, 3).map((t) => <li key={t}>{t}</li>)}{left.length > 3 && <li>and {left.length - 3} more</li>}</ul>}
                <div className="tyr__bar2"><i><u style={{ width: `${(w.current / w.max) * 100}%` }} /></i><span>{nf(w.current)} / {nf(w.max)}{w.points ? `, +${w.points} AP` : ""}{w.region ? `, +1 ${w.region} mastery` : ""}</span></div></li>
            ); })}</ul>
          )}
        </section>
      </div>
    </main>
  );
}
