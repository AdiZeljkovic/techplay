"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Track } from "@/components/Session";
import { Icon } from "@/components/ui";
import type { Rel } from "@/lib/calendar";
import { ShelfBtn, statusOf, useShelf } from "../games/Shelf";
import { usePeek } from "../games/Tile";

/* The whole day (redrawn 2026-12-25, same idea and the same parts): the card the quick look comes in as, standing on the
   colour the day's sheet stands on. The calendar leaf and the day's name on top, then every game dated for it as the sheet's
   own lines: the picture whole and framed, the name, where it plays, and the one thing you can do with it (the bell while it
   is still to come, the shelf once it is out). A day can hold two hundred games, so it opens on the first forty and the rest
   are one bar away. A click on a game opens the quick look over this card. The earlier drawer (Day in Cal.tsx) went with the
   old calendar, to _obrisano/2026-12-28/ciscenje/izvor-prije. */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const FIRST = 40;
const fmt = (n: number) => n.toLocaleString("en-GB");
const seeds = (l: Rel[]) => l.map(({ slug, name, cover, soon }) => ({ slug, name, cover, soon }));

function Game({ g, list }: { g: Rel; list: Rel[] }) {
  const go = usePeek(g, seeds(list));
  const st = statusOf(useShelf()[g.slug]);
  const words = [g.plats, g.genres.join(", ")].filter(Boolean).join(" \u00B7 ");
  return (
    <li className="cdy__r">
      <a data-peek="" href={`/games/${g.slug}`} onClick={go}>
        <span className="cdy__p">{g.cover && <img src={g.cover} alt="" loading="lazy" referrerPolicy="no-referrer" />}</span>
        <span className="cdy__x"><b>{g.name}</b>{(st || words) && <small>{st && <i>{st[1]}</i>}{st && words && " \u00B7 "}{words}</small>}</span>
      </a>
      {g.soon ? <Track slug={g.slug} name={g.name} kind="row" /> : <ShelfBtn g={g} />}
    </li>
  );
}

export function DaySheet({ on, q, tone, when, onClose }: { on: string; q: string; tone?: string; when?: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [got, setGot] = useState<Rel[] | null | false>(null), [all, setAll] = useState(false), [again, setAgain] = useState(0), [up, setUp] = useState(false);
  useEffect(() => { const el = box.current!; if (!el.open) el.showModal(); }, []);
  useEffect(() => {
    let live = true;
    setGot(null);
    fetch(`/api/calendar?date=${on}${q ? `&${q}` : ""}`).then((r) => (r.ok ? r.json() : null)).then((r) => { if (live) setGot(r?.games ?? false); }).catch(() => { if (live) setGot(false); });
    return () => { live = false; };
  }, [on, q, again]);
  const list = got || [], shown = all ? list : list.slice(0, FIRST);
  const name = LONG.format(Date.parse(on));
  const note = [when, got ? `${fmt(list.length)} ${list.length === 1 ? "game" : "games"}` : ""].filter(Boolean).join(" \u00B7 ");
  return (
    <dialog className="cdy" ref={box} aria-labelledby="cdy-t" style={tone ? ({ ["--c" as string]: tone } as CSSProperties) : undefined} onClose={onClose}
      onClick={(e) => { if (e.target === box.current) box.current?.close(); }}>
      <header className={up ? "cdy__h is-up" : "cdy__h"}>
        <span className="rp__lf" aria-hidden="true"><i>{MON[Number(on.slice(5, 7)) - 1]}</i><b>{Number(on.slice(8))}</b></span>
        <div><h2 id="cdy-t">{name}</h2>{note && <p aria-live="polite">{note}</p>}</div>
        <button className="cdy__k" type="button" aria-label="Close" onClick={() => box.current?.close()}><Icon n="x" /></button>
      </header>
      <div className="cdy__s" onScroll={(e) => setUp(e.currentTarget.scrollTop > 4)}>
        {got === false ? (
          <div className="cdy__e"><p>This day did not load.</p><button className="btn" type="button" onClick={() => setAgain(again + 1)}>Try again</button></div>
        ) : got === null ? (
          <>
            <p className="cdy__sr" role="status">Loading</p>
            <ol className="cdy__l is-wait" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((n) => <li key={n}><i /><span /></li>)}</ol>
          </>
        ) : (
          <>
            <ol className="cdy__l">{shown.map((g) => <Game key={g.slug} g={g} list={list} />)}</ol>
            {!all && list.length > FIRST && <button className="cdy__all" type="button" onClick={() => setAll(true)}><span>All {fmt(list.length)} games</span><i aria-hidden="true" /></button>}
          </>
        )}
      </div>
    </dialog>
  );
}
