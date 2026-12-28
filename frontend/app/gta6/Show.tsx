"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Key, usePad, useTick } from "@/components/GameUi";
import type { Thing } from "@/lib/gta6";
import { useDone } from "./Done";

/* One thing at a time on the floor, the rest within reach. The database has names and pictures for these, so that is all this shows. */
export function Show({ items, what, title, lead, verb, verbOn }: { items: Thing[]; what: "vehicles" | "weapons"; title: string; lead: string; verb: string; verbOn: string }) {
  const { done, flip } = useDone(), { on, flip: sound, play } = useTick();
  const [q, setQ] = useState(""), [at, setAt] = useState(0);
  const strip = useRef<HTMLUListElement>(null), stage = useRef<HTMLDivElement>(null);
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return t ? items.filter((i) => i.name.toLowerCase().includes(t)) : items; }, [items, q]);
  const cur = list[Math.min(at, Math.max(0, list.length - 1))], got = items.filter((i) => done.has(`${what}:${i.slug}`)).length;

  const go = (d: number) => { if (!list.length) return; setAt((a) => (a + d + list.length) % list.length); play(520); };
  const live_ = useRef(go); live_.current = go;
  useEffect(() => { setAt(0); }, [q]);
  useEffect(() => { strip.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }, [at, q]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") { e.preventDefault(); live_.current(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); live_.current(-1); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const pad = usePad({ left: () => go(-1), right: () => go(1), a: () => {}, x: () => {}, y: () => {} });

  return (
    <div className={`vcs is-${what}`}>
      <section className="vcs__stage" ref={stage}>
        {what === "vehicles" && cur && <img key={cur.image} className="vcs__bg" src={cur.image} alt="" />}
        <div className="vcs__in wrap">
          <div className="vcs__h">
            <h1>{title}</h1>
            <p>{lead}</p>
            <label><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={items.length ? `Search ${items.length} ${what}` : `Search ${what}`} aria-label={`Search ${what}`} /></label>
            {items.length > 0 && <p className="vcs__pr"><b>{got} of {items.length}</b><i><u style={{ width: `${got / items.length * 100}%` }} /></i></p>}
          </div>
          {cur ? (
            <div className="vcs__c" aria-live="polite">
              {what === "weapons" && <img key={cur.image} className="vcs__w" src={cur.image} alt="" />}
              <h2>{cur.name}</h2>
              <small>{at + 1} of {list.length}</small>
              <div className="vcs__v">
                <button type="button" onClick={() => go(-1)} aria-label="Previous">Previous</button>
                <button type="button" onClick={() => go(1)} aria-label="Next">Next</button>
                <button type="button" className="vcs__got" aria-pressed={done.has(`${what}:${cur.slug}`)} onClick={() => flip(`${what}:${cur.slug}`)}>{done.has(`${what}:${cur.slug}`) ? verbOn : verb}</button>
              </div>
            </div>
          ) : <p className="vcs__0">{items.length ? "Nothing by that name." : `The ${what} did not load. Try again in a moment.`}</p>}
        </div>
        <ul className="vcs__h2 trk__h wrap"><li><Key k="←" pad={pad} g="LS" /><Key k="→" pad={pad} g="LS" />Browse</li><li><button type="button" className="trk__so" aria-pressed={on} onClick={sound}>Sound {on ? "on" : "off"}</button></li></ul>
      </section>
      <ul className="vcs__s wrap" ref={strip}>
        {list.map((i, n) => <li key={i.slug}><button type="button" aria-current={n === at} onClick={() => { setAt(n); play(520); stage.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><img src={i.image} alt="" loading="lazy" /><span>{i.name}</span>{done.has(`${what}:${i.slug}`) && <em>{verbOn}</em>}</button></li>)}
      </ul>
    </div>
  );
}
