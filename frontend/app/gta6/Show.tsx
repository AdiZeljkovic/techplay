"use client";
import { shot } from "@/lib/shot";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Thing } from "@/lib/gta6";
import { Keep, useDone } from "./Done";

/* The whole garage, or the whole arsenal, as a list to look through and tick off. A click opens the picture larger, no wider than
   the pictures can bear: most are 640 pixels, which is why the full-screen stage that stood here went. */
type Group = [label: string, kinds: string[]];
const GROUPS: Record<"vehicles" | "weapons", Group[]> = {
  vehicles: [
    ["Sports cars", ["Super", "Sports"]], ["Muscle", ["Muscle"]], ["Sedans and coupes", ["Sedan", "Coupe"]], ["SUVs", ["SUV"]],
    ["Off-road, pickups", ["Off-Road", "Pickup"]], ["Bikes", ["Motorcycle", "Bicycle"]], ["Boats", ["Boat"]], ["Aircraft", ["Aircraft", "Helicopter"]],
    ["Vans, trucks", ["Van", "Commercial", "Utility"]], ["Police", ["Emergency"]],
  ],
  weapons: [
    ["Pistols", ["Pistol"]], ["SMGs", ["SMG"]], ["Rifles", ["Rifle"]], ["Shotguns", ["Shotgun"]], ["Sniper rifles", ["Sniper"]],
    ["Heavy", ["Heavy", "Explosive"]], ["Thrown", ["Thrown"]], ["Melee", ["Melee"]],
  ],
};
const FIRST = 24;
const NAMES: Record<string, string> = { Emergency: "Police", Sniper: "Sniper rifle" };
const Check = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6 7.4-8" /></svg>;

export function Show({ items, what, verb }: { items: Thing[]; what: "vehicles" | "weapons"; verb: string }) {
  const { done, flip } = useDone();
  const [q, setQ] = useState(""), [group, setGroup] = useState(""), [hide, setHide] = useState(false), [open, setOpen] = useState<string | null>(null), [all, setAll] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const has = (i: Thing) => done.has(`${what}:${i.slug}`), got = items.filter(has).length;
  const groups = GROUPS[what].map(([l, ks]) => ({ l, ks, n: items.filter((i) => ks.includes(i.kind)).length })).filter((g) => g.n);
  const kinds = groups.find((g) => g.l === group)?.ks;
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter((i) => (!t || `${i.name} ${i.kind}`.toLowerCase().includes(t)) && (!kinds || kinds.includes(i.kind)) && (!hide || !done.has(`${what}:${i.slug}`)));
  }, [items, q, kinds, hide, done, what]);

  /* a hundred and twenty pictures bury the rest of the page, so the untouched list stops after six rows */
  const short = !all && !q.trim() && !kinds && !hide && list.length > FIRST * 2;

  /* Ticking something off while the ticked ones are hidden must not pull it out from under the reader, so the window keeps its own order */
  const [row, setRow] = useState<Thing[]>([]);
  const at = row.findIndex((i) => i.slug === open), cur = at < 0 ? undefined : row[at];
  const show = (slug: string) => { setRow(list); setOpen(slug); };
  const go = (d: number) => { if (at >= 0 && row.length > 1) setOpen(row[(at + d + row.length) % row.length].slug); };
  useEffect(() => { const d = box.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);

  if (!items.length) return <p className="gtl__0 wrap">The {what} did not load. Try again in a moment.</p>;
  return (
    <section className="gtl wrap" aria-label={`All ${what}`}>
      <div className="gtl__bar">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${items.length} ${what}`} aria-label={`Search ${what}`} />
        <p><b>{got}</b> of {items.length} {verb}<i aria-hidden="true"><u style={{ width: `${(got / items.length) * 100}%` }} /></i></p>
        <label><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />Hide {verb}</label>
        <Keep />
      </div>
      {groups.length > 1 && (
        <div className="gtl__k" role="group" aria-label={`Kinds of ${what}`}>
          <button type="button" aria-pressed={!kinds} onClick={() => setGroup("")}>All<small>{items.length}</small></button>
          {groups.map((g) => <button type="button" key={g.l} aria-pressed={g.l === group} onClick={() => setGroup(g.l)}>{g.l}<small>{g.n}</small></button>)}
        </div>
      )}
      {list.length ? (
        <ul className={`gtl__g is-${what}`}>
          {(short ? list.slice(0, FIRST) : list).map((i) => (
            <li key={i.slug} className={has(i) ? "is-done" : undefined}>
              <button type="button" className="gtl__o" onClick={() => show(i.slug)}><span><img src={shot(i.image, 640)} alt="" loading="lazy" /></span><b>{i.name}</b><small>{NAMES[i.kind] ?? i.kind}{i.spots > 0 && <i>{i.kind && ", "}{i.spots} on the map</i>}</small></button>
              <button type="button" className="gtl__t" aria-pressed={has(i)} aria-label={`${i.name}: ${verb}`} title={`Mark as ${verb}`} onClick={() => flip(`${what}:${i.slug}`)}><Check /></button>
            </li>
          ))}
        </ul>
      ) : <p className="gtl__0">{hide && got === items.length ? `You have ${verb} them all.` : "Nothing matches that."}</p>}
      {short && <button type="button" className="gtl__m" onClick={() => setAll(true)}>Show all {list.length} {what}</button>}

      <dialog ref={box} className={`gtd is-${what}`} aria-label={cur?.name} onClose={() => setOpen(null)} onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}
        onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); }}>
        {cur && (
          <div>
            <span className="gtd__p"><img key={cur.image} src={cur.image} alt="" /></span>
            <div className="gtd__t">
              <div><h2>{cur.name}</h2>{cur.kind && <p>{NAMES[cur.kind] ?? cur.kind}</p>}</div>
              <button type="button" className="gtd__got" aria-pressed={has(cur)} onClick={() => flip(`${what}:${cur.slug}`)}>{has(cur) && <Check />}{has(cur) ? verb[0].toUpperCase() + verb.slice(1) : `Mark as ${verb}`}</button>
              {cur.spots > 0 && <a href={`/gta6/map?show=${what.slice(0, -1)}&q=${encodeURIComponent(`"${cur.name}"`)}`}>{cur.spots === 1 ? "One place" : `${cur.spots} places`} on the map</a>}
              {row.length > 1 && <nav><button type="button" onClick={() => go(-1)}>Previous</button><small>{at + 1} of {row.length}</small><button type="button" onClick={() => go(1)}>Next</button></nav>}
            </div>
            <button type="button" className="gtd__x" onClick={() => setOpen(null)} aria-label="Close">×</button>
          </div>
        )}
      </dialog>
    </section>
  );
}
