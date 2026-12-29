"use client";
import { shot } from "@/lib/shot";
import { useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { Track, useSession } from "@/components/Session";

const FILTERS = [["all", "All"], ["pc", "PC"], ["playstation", "PlayStation"], ["xbox", "Xbox"], ["nintendo", "Nintendo"]] as const;
const ALL = 8;

const away = (g: { days: number }) => (g.days === 0 ? "Out today" : g.days === 1 ? "Out tomorrow" : `In ${g.days} days`);

/* Coming up, "Plakati" (chosen 2026-12-22): every date as a poster in one low row. The poster is a tall slice of the game itself,
   the calendar leaf with the date stands on it, the name is written on the poster and the bell sets a reminder. */
export type Rel = { slug: string; name: string; url: string; slice: string; slicePos: string; mon: string; day: string; days: number; fam: string[] };
export function Releases({ items }: { items: Rel[] }) {
  const { user, list } = useSession();
  const [f, setF] = useState("all");
  const row = useRef<HTMLOListElement>(null);

  const active = user !== "member" && f === "mine" ? "all" : f;
  const shown = useMemo(() => items.filter((g) => active === "all" || (active === "mine" ? list.has(g.slug) : g.fam.includes(active))).slice(0, ALL), [items, active, list]);
  const reduce = () => document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const filter = (k: string) => { setF(k); if (row.current) row.current.scrollLeft = 0; };
  const move = (d: number) => row.current?.scrollBy({ left: d * 336, behavior: reduce() ? "auto" : "smooth" });
  const isMine = (g: Rel) => user === "member" && list.has(g.slug);

  return (
    <section className="rel rel--row" id="next" aria-labelledby="h-rel">
      <div className="wrap">
        <div className="rel__head">
          <h2 id="h-rel">Coming up</h2>
          <div className="rel__f" role="group" aria-label="Filter by platform">
            {FILTERS.map(([k, l]) => { const n = k === "all" ? items.length : items.filter((g) => g.fam.includes(k)).length; return <button key={k} type="button" disabled={!n} aria-pressed={active === k} onClick={() => filter(k)}>{l}<small>{n}</small></button>; })}
            <button className="for-member" type="button" aria-pressed={active === "mine"} onClick={() => filter("mine")}>On your list</button>
          </div>
          <div className="rel__n">
            <button className="rnd" type="button" aria-label="Earlier" onClick={() => move(-1)}><Icon n="left" /></button>
            <button className="rnd" type="button" aria-label="Later" onClick={() => move(1)}><Icon n="arrow" /></button>
          </div>
        </div>
        <p className="sr" role="status">{shown.length} of {items.length} releases shown</p>
        <ol className="rj" ref={row} aria-label="Upcoming releases">
          {shown.map((g) => (
            <li key={g.slug} className={`rj__c${isMine(g) ? " is-mine" : ""}`}>
              <a className="rj__hit" href={g.url}>
                <img src={shot(g.slice, 640)} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ objectPosition: g.slicePos }} />
                <span className="rp__lf" aria-hidden="true"><i>{g.mon}</i><b>{Number(g.day)}</b></span>
                <span className="rj__x"><b>{g.name}</b><small>{away(g)}</small></span>
              </a>
              <div className="rj__act"><Track slug={g.slug} name={g.name} kind="row" /></div>
            </li>
          ))}
          {!shown.length && <li className="rel__none">Nothing on your list in these dates yet.</li>}
        </ol>
      </div>
    </section>
  );
}
