"use client";
import { useState } from "react";
import { useGw2 } from "./Account";
import { Out } from "./Bits";
import type { Gw2Masteries, PublicMasteryRegion } from "./types";

/* A track is a ladder. The rungs get wider as they get dearer, so the cost of finishing is the first thing you see.
   Every region is in the page and the buttons choose which one shows, so the whole catalogue can be read without a script. */
export function Masteries({ regions }: { regions: PublicMasteryRegion[] }) {
  const mine = useGw2<Gw2Masteries>("/gw2/masteries").data, [on, setOn] = useState(regions[0]?.region);
  const paid = new Map((mine?.regions ?? []).flatMap((r) => r.tracks.map((t) => [t.id, t.tiers_paid] as const)));
  return (
    <>
      <ul className="chs chs--b">{regions.map((x) => <li key={x.region}><button type="button" aria-pressed={x.region === on} onClick={() => setOn(x.region)}>{x.region}</button></li>)}</ul>
      {regions.map((r) => { const my = mine?.regions.find((x) => x.region === r.region); return (
        <section key={r.region} aria-label={r.region} hidden={r.region !== on}>
          <p className="lead">{r.points_total} points to finish {r.region}{my ? `. You have earned ${my.earned} and spent ${my.spent}` : ""}{r.paired ? "" : ". The game's account data does not report this region yet"}.</p>
          <ul className="trks">
            {r.tracks.map((t) => {
              const have = paid.get(t.id), max = Math.max(1, ...t.levels.map((l) => l.point_cost));
              return (
                <li key={t.id} id={t.slug} className="pl">
                  <div className="pl__h"><h2><Out w={t.wiki}>{t.name}</Out></h2><p>{t.points_total} points</p></div>{t.requirement && <p className="tyr__fine">{t.requirement}</p>}
                  <ol className="rungs">{t.levels.map((l, i) => <li key={l.name} className={have === undefined ? "" : i < have ? "is-have" : i === have ? "is-next" : ""}>{l.icon ? <img src={l.icon} alt="" width={44} height={44} loading="lazy" /> : <span />}<i style={{ width: `${Math.max(14, l.point_cost / max * 100)}%` }}><b>{l.point_cost}</b></i><div><h3>{l.name}</h3>{l.description && <p>{l.description}</p>}</div></li>)}</ol>
                </li>
              );
            })}
          </ul>
        </section>
      ); })}
    </>
  );
}