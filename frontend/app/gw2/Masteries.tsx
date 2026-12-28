"use client";
import { useState } from "react";
import { useGw2 } from "./Account";
import type { Gw2Masteries, PublicMasteryRegion } from "./types";

/* A track is a ladder. The rungs get wider as they get dearer, so the cost of finishing is the first thing you see.
   Every region is in the page and the buttons choose which one shows, so the whole catalogue can be read without a script. */
export function Masteries({ regions }: { regions: PublicMasteryRegion[] }) {
  const mine = useGw2<Gw2Masteries>("/gw2/masteries").data, [on, setOn] = useState(regions[0]?.region);
  const paid = new Map((mine?.regions ?? []).flatMap((r) => r.tracks.map((t) => [t.id, t.tiers_paid] as const)));
  return (
    <div className="wrap tyr__ms">
      <ul className="tyr__regs">{regions.map((x) => <li key={x.region}><button type="button" aria-pressed={x.region === on} onClick={() => setOn(x.region)}>{x.region}</button></li>)}</ul>
      {regions.map((r) => { const my = mine?.regions.find((x) => x.region === r.region); return (
        <section key={r.region} aria-label={r.region} hidden={r.region !== on}>
          <p className="tyr__sub2">{r.points_total} points to finish {r.region}{my ? `. You have earned ${my.earned} and spent ${my.spent}` : ""}{r.paired ? "" : ". The game's account data does not report this region yet"}.</p>
          <ul className="tyr__trs">
            {r.tracks.map((t) => {
              const have = paid.get(t.id), max = Math.max(1, ...t.levels.map((l) => l.point_cost));
              return (
                <li key={t.id} id={t.slug}>
                  <div className="tyr__trh"><h2>{t.name}</h2>{t.requirement && <p>{t.requirement}</p>}{t.wiki?.url && <a href={t.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</div>
                  <ol className="tyr__rungs">{t.levels.map((l, i) => <li key={l.name} className={have === undefined ? "" : i < have ? "is-have" : i === have ? "is-next" : ""}>{l.icon ? <img src={l.icon} alt="" width={44} height={44} loading="lazy" /> : <span />}<i style={{ width: `${Math.max(14, l.point_cost / max * 100)}%` }}><b>{l.point_cost}</b></i><div><h3>{l.name}</h3>{l.description && <p>{l.description}</p>}</div></li>)}</ol>
                </li>
              );
            })}
          </ul>
        </section>
      ); })}
    </div>
  );
}