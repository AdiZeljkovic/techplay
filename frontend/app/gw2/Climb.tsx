"use client";
import { useMemo, useState } from "react";
import { useAccount, Gate, Notice, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { Banner } from "./Frame";
import { nf } from "./hero";
import { Wins } from "./Trophies";
import type { Gw2Masteries, PointToGet } from "./types";

const ORDER = ["Central Tyria", "Heart of Thorns", "Path of Fire", "Icebrood Saga", "End of Dragons", "Secrets of the Obscure", "Janthir Wilds", "Visions of Eternity"];
const rank = (r: string) => { const i = ORDER.indexOf(r); return i < 0 ? ORDER.length : i; };

/* The account's masteries, region by region: how far each one is, what the points already earned buy, where the next ones are,
   and the achievements closest to done. Every cost is the game's own catalogue; the progress is the account's. */
export function Climb() {
  const { conn } = useAccount(), q = useGw2<Gw2Masteries>("/gw2/masteries"), m = q.data;
  const rows = useMemo(() => (m?.regions ?? []).map((r) => ({
    ...r, name: r.region, done: r.tracks.filter((t) => t.finished).length,
    /* A null count is an insight list we never read, so every insight on the map is listed and none is called missing */
    maps: r.zones.map((z) => ({ ...z, open: z.collected === null ? z.total : z.total - z.collected })).filter((z) => z.open > 0).sort((a, b) => b.open - a.open),
    next: r.tracks.filter((t) => !t.finished && t.next_cost !== null).map((t) => ({ t, cost: t.next_cost!, icon: t.tier_icons[t.tiers_paid] })).sort((a, b) => a.cost - b.cost || a.t.id - b.t.id),
    nearly: r.points_to_get.filter((p): p is Extract<PointToGet, { kind: "achievement" }> => p.kind === "achievement"),
  })).sort((a, b) => rank(a.region) - rank(b.region)), [m]);
  /* Open on the region with the most still to earn among those where we can name somewhere to earn it */
  const first = useMemo(() => { const can = rows.filter((r) => r.points_to_get.length), of = can.length ? can : rows; return of.length ? of.reduce((best, r) => (r.points_needed > best.points_needed ? r : best)).name : null; }, [rows]);
  const [pick, setPick] = useState<string | null>(null), on = rows.find((r) => r.name === (pick ?? first)) ?? rows[0], known = !!m?.insights_known;

  return (
    <main id="main" className="tyr">
      <Banner art="masteries" on="Hero" hero="Masteries" title="Masteries and easy wins" line="Where each region's next points are, what the unspent ones already buy, and what is closest to done. Points are locked to the region that earned them." />
      {m && <TopAd />}
      <div className="wrap tyr__next">
        {!m ? <Gate q={q} what="Every mastery region on your account: the points you have, what they buy today, and where the next ones are." /> : <>
          <Notice />
          {!on ? <p className="tyr__none">{conn?.permissions.includes("progression") === false ? "Your key has no progression permission, so we cannot see your masteries." : "No mastery region has been read for this account."}</p> : (
            <>
              <ul className="tyr__regs" aria-label="Region">{rows.map((r) => <li key={r.name}><button type="button" aria-pressed={r === on} onClick={() => setPick(r.name)}>{r.name}</button></li>)}</ul>
              <section className="cmb__hd" aria-labelledby="cmb-h">
                <h2 id="cmb-h">{on.name}</h2>
                <p className="cmb__pct"><b>{Math.round(on.percent)}%</b><span>{nf(on.points_spent)} of {nf(on.points_total)} mastery points spent, {on.done} of {on.tracks.length} tracks finished</span></p>
                <i className="cmb__bar"><u style={{ width: `${Math.min(100, on.percent)}%` }} /></i>
                <ul className="tyr__facts">
                  <li><b>{nf(on.unspent)}</b><span>unspent points, only for this region</span></li>
                  <li><b>{nf(on.maps.reduce((n, z) => n + z.open, 0))}</b><span>{known ? "insights still on the maps for you" : "insights on the maps. We have not read which are yours"}</span></li>
                  <li><b>{nf(on.points_needed)}</b><span>more points would buy everything here</span></li>
                </ul>
              </section>
              <div className="tyr__two">
                <section aria-labelledby="cmb-buy">
                  <h2 id="cmb-buy" className="tyr__h">What the points buy</h2>
                  <p className="tyr__fine">The next tier on every track not finished, cheapest first. A tier needs its experience filled as well as the points.</p>
                  {on.next.length === 0 ? <p className="tyr__none">Every {on.name} track is finished.</p> : (
                    <ul className="cmb__buy">{on.next.map((n) => (
                      <li key={n.t.id} className={n.t.affordable ? "is-ok" : ""}>
                        {n.icon ? <img src={n.icon} alt="" width={44} height={44} loading="lazy" /> : <span />}
                        <div><b>{n.t.next_tier ?? `Tier ${n.t.tiers_paid + 1}`}</b><small>{n.t.wiki ? <a href={n.t.wiki.url} target="_blank" rel="noopener noreferrer">{n.t.name}</a> : n.t.name}, tier {n.t.tiers_paid + 1} of {n.t.tiers}</small></div>
                        <em><b>{n.cost} {n.cost === 1 ? "point" : "points"}</b><small>{n.t.affordable ? "Within reach now" : `${Math.max(0, n.cost - on.unspent)} more to earn`}</small></em>
                      </li>
                    ))}</ul>
                  )}
                </section>
                <section aria-labelledby="cmb-where">
                  <h2 id="cmb-where" className="tyr__h">Where the next points are</h2>
                  <p className="tyr__fine">{known ? `Insights still on ${on.name} maps for you, most first.` : `Insights on ${on.name} maps. We have not read which ones you have.`} Each opens in the atlas with its waypoint codes.</p>
                  {on.maps.length === 0 ? <p className="tyr__none">{known && on.zones.length ? "Every insight here is collected." : "No insights on these maps."}</p> : (
                    <ul className="tyr__pr">{on.maps.slice(0, 8).map((z) => <li key={z.id}><span><a href={`/gw2/database/insights/${z.id}-${z.slug}`}>{z.name}</a><small>{z.collected === null ? `${z.total} on the map` : `${z.open} of ${z.total} left`}</small></span>{z.collected !== null && <><b>{z.collected} / {z.total}</b><i><u style={{ width: `${(z.collected / Math.max(1, z.total)) * 100}%` }} /></i></>}</li>)}</ul>
                  )}
                  {on.nearly.length > 0 && <><h3 className="tyr__h3">Achievements about to pay one</h3><ul className="tyr__ex">{on.nearly.map((w) => <li key={w.id}>{w.wiki ? <a href={w.wiki.url} target="_blank" rel="noopener noreferrer"><b>{w.name ?? "Unnamed achievement"}</b></a> : <b>{w.name ?? "Unnamed achievement"}</b>}<small>{w.next_step ?? `${nf(w.current)} of ${nf(w.max)}`}</small></li>)}</ul></>}
                  <p className="tyr__lk"><a href="/gw2">Plan an evening around them</a><a href="/gw2/database/masteries">Every tier in the catalogue</a></p>
                  <RailAd />
                </section>
              </div>
            </>
          )}
          <section aria-labelledby="cmb-win" className="cmb__win">
            <h2 id="cmb-win" className="tyr__h">Easy wins</h2>
            <p className="tyr__fine">Across the whole account, not just {on?.name ?? "one region"}: achievements most of the way done, the ones that pay a mastery point first.</p>
            {m.easy_wins.length === 0 ? <p className="tyr__none">Nothing is close to finishing right now.</p> : <Wins list={m.easy_wins} />}
          </section>
          {m.unpaired.length > 0 && <p className="tyr__fine tyr__gap">The game's account data does not say which of your points belong to {m.unpaired.map((t) => t.name).join(", ")}, so {m.unpaired.length === 1 ? "that track is" : "those tracks are"} only in <a href="/gw2/database/masteries">the catalogue</a>.</p>}
        </>}
      </div>
    </main>
  );
}