"use client";
import { useMemo, useState } from "react";
import { useAccount, Gate, Notice, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Bar, Out, Pic } from "./Bits";
import { Page } from "./Frame";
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
    <Page art="masteries" on="Hero" hero="Masteries" ad={!!m} title="Masteries" line="Where each region's next points are, what the unspent ones already buy, and what is closest to done. Points are locked to the region that earned them.">
      {!m ? <Gate q={q} what="Every mastery region on your account: the points you have, what they buy today, and where the next ones are." /> : <>
        <Notice />
        {!on ? <section className="pl"><p>{conn?.permissions.includes("progression") === false ? "Your key has no progression permission, so we cannot see your masteries." : "No mastery region has been read for this account."}</p></section> : (
          <div className="gw__g">
            <ul className="regs" aria-label="Region">{rows.map((r) => <li key={r.name}><button type="button" aria-pressed={r === on} onClick={() => setPick(r.name)}><b>{r.name}</b><small>{r.points_needed <= 0 ? "Finished" : r.unspent ? `${r.unspent} to spend` : `${Math.round(r.percent)}%`}</small><Bar a={r.percent} b={100} /></button></li>)}</ul>
            <section className="pl reg" aria-labelledby="cmb-h">
              <div><h2 id="cmb-h">{on.name}</h2><p>{nf(on.points_spent)} of {nf(on.points_total)} points spent, {on.done} of {on.tracks.length} tracks finished</p></div>
              <ul className="fc">
                <li><b>{nf(on.unspent)}</b><span>unspent, only for this region</span></li>
                <li><b>{nf(on.maps.reduce((n, z) => n + z.open, 0))}</b><span>{known ? "insights left on the maps" : "insights on the maps, yours not read"}</span></li>
                <li><b>{nf(on.points_needed)}</b><span>more points buy everything here</span></li>
              </ul>
            </section>
            <div className="gw__col c7">
            <section className="pl" aria-labelledby="cmb-buy">
              <h2 id="cmb-buy">What the points buy</h2>
              <p className="tyr__fine">The next tier on every track not finished, cheapest first. A tier needs its experience filled as well as the points.</p>
              {on.next.length === 0 ? <p>Every {on.name} track is finished.</p> : (
                <ul className="ls">{on.next.map((n) => (
                  <li key={n.t.id}>
                    <Pic src={n.icon} n={44} />
                    <div><b>{n.t.next_tier ?? `Tier ${n.t.tiers_paid + 1}`}</b><small><Out w={n.t.wiki}>{n.t.name}</Out>, tier {n.t.tiers_paid + 1} of {n.t.tiers}</small></div>
                    <em>{n.cost} {n.cost === 1 ? "point" : "points"}<small className={n.t.affordable ? "is-ok" : ""}>{n.t.affordable ? "Within reach now" : `${Math.max(0, n.cost - on.unspent)} more to earn`}</small></em>
                  </li>
                ))}</ul>
              )}
            </section>
              {on.nearly.length > 0 && <section className="pl"><h2>Achievements about to pay one</h2><ul className="ls ls--n">{on.nearly.map((w) => <li key={w.id}><div><b><Out w={w.wiki}>{w.name ?? "Unnamed achievement"}</Out></b><small>{w.next_step ?? `${nf(w.current)} of ${nf(w.max)}`}</small></div></li>)}</ul></section>}
            </div>
            <div className="gw__col c5">
              <section className="pl" aria-labelledby="cmb-where">
                <h2 id="cmb-where">Where the next points are</h2>
                <p className="tyr__fine">{known ? `Insights still on ${on.name} maps for you, most first.` : `Insights on ${on.name} maps. We have not read which ones you have.`} Each opens in the atlas with its waypoint codes.</p>
                {on.maps.length === 0 ? <p>{known && on.zones.length ? "Every insight here is collected." : "No insights on these maps."}</p> : (
                  <ul className="ls ls--n">{on.maps.slice(0, 8).map((z) => <li key={z.id}><div><b><a href={`/gw2/database/insights/${z.id}-${z.slug}`}>{z.name}</a></b></div><em>{z.collected === null ? `${z.total} on the map` : `${z.open} of ${z.total} left`}</em></li>)}</ul>
                )}
                <p className="tyr__lk"><a href="/gw2">Plan an evening around them</a><a href="/gw2/database/masteries">Every tier in the catalogue</a></p>
              </section>
            </div>
            <section className="pl" aria-labelledby="cmb-win">
              <div className="pl__h"><h2 id="cmb-win">Easy wins</h2><p>Across the whole account, the ones that pay a mastery point first</p></div>
              {m.easy_wins.length === 0 ? <p>Nothing is close to finishing right now.</p> : <Wins list={m.easy_wins} />}
            </section>
            {m.unpaired.length > 0 && <p className="tyr__fine">The game&apos;s account data does not say which of your points belong to {m.unpaired.map((t) => t.name).join(", ")}, so {m.unpaired.length === 1 ? "that track is" : "those tracks are"} only in <a href="/gw2/database/masteries">the catalogue</a>.</p>}
          </div>
        )}
        <RailAd />
      </>}
    </Page>
  );
}
