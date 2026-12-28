"use client";
import { useState } from "react";
import type { MasteryRegion } from "@/lib/gw2";
import { useAccount } from "./Account";
import { SampleNote } from "./Frame";

/* A track is a ladder. The rungs get wider as they get dearer, so the cost of finishing is the first thing you see. */
export function Masteries({ regions, icons }: { regions: MasteryRegion[]; icons: Record<number, (string | null)[]> }) {
  const { snap } = useAccount();
  const [on, setOn] = useState(regions[0]?.region), r = regions.find((x) => x.region === on) ?? regions[0];
  const mine = snap.regions.find((x) => x.region === r.region), paid = new Map(snap.tracks.map((t) => [t.id, t.paid]));
  return (
    <div className="wrap tyr__ms">
      <SampleNote />
      <ul className="tyr__regs">{regions.map((x) => <li key={x.region}><button type="button" aria-pressed={x === r} onClick={() => setOn(x.region)}>{x.region}</button></li>)}</ul>
      <p className="tyr__sub2">{r.points_total} points to finish {r.region}{mine ? `. ${snap.source === "key" ? "You have" : "This account has"} earned ${mine.earned} and spent ${mine.spent}` : ""}{r.paired ? "" : ". The game's account data does not report this region yet"}.</p>
      <ul className="tyr__trs">
        {r.tracks.map((t) => {
          const have = paid.get(t.id) ?? 0, max = Math.max(...t.levels.map((l) => l.point_cost));
          return (
            <li key={t.id}>
              <div className="tyr__trh"><h2>{t.name}</h2><p>{t.requirement}</p>{t.wiki?.url && <a href={t.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</div>
              <ol className="tyr__rungs">{t.levels.map((l, i) => <li key={l.name} className={i < have ? "is-have" : i === have ? "is-next" : ""}>{icons[t.id]?.[i] ? <img src={icons[t.id][i] as string} alt="" width={44} height={44} loading="lazy" /> : <span />}<i style={{ width: `${Math.max(14, l.point_cost / max * 100)}%` }}><b>{l.point_cost}</b></i><div><h3>{l.name}</h3><p>{l.description}</p></div></li>)}</ol>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
