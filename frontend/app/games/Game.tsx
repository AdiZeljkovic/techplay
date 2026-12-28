"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui";
import type { Game } from "@/lib/game";
import { Peek } from "./Peek";
import { type Seed } from "./Shelf";
import { PeekCtx } from "./Tile";

/* The same quick look as the database, so a cover behaves the same everywhere */
export function PeekHost({ children }: { children: ReactNode }) {
  const [trail, setTrail] = useState<Seed[]>([]);
  const [from, setFrom] = useState<Seed[]>([]);
  const open = useCallback((g: Seed, list?: Seed[]) => { setFrom(list ?? []); setTrail([g]); }, []);
  const seen = trail[trail.length - 1];
  return (
    <PeekCtx.Provider value={open}>
      {children}
      {seen && <Peek seed={seen} list={from} back={trail.length > 1} onGo={(g) => setTrail((t) => [...t, g])} onJump={(g) => setTrail([g])} onBack={() => setTrail((t) => t.slice(0, -1))} onClose={() => setTrail([])} />}
    </PeekCtx.Provider>
  );
}

export function Story({ paras }: { paras: string[] }) {
  const [all, setAll] = useState(false);
  const more = paras.length > 2 || paras.join("").length > 900;
  return (
    <>
      <div className={`gpg__t${more && !all ? " is-cut" : ""}`} id="gpg-story">{(all ? paras : paras.slice(0, 2)).map((p, i) => <p key={i}>{p}</p>)}</div>
      {more && <button className="lnk" type="button" aria-expanded={all} aria-controls="gpg-story" onClick={() => setAll(!all)}>{all ? "Show less" : "Read more"}</button>}
    </>
  );
}

/* How long it takes is only useful against your own week: the answer stands beside the question, under them how you play in a row
   of plates and the hours a week on a bar whose red disc carries the number (play.css). */
const PACE_NAME: Record<string, string> = { Rushed: "Main story", Normally: "Story + extras", Completionist: "Completionist" };
const MOST = 40, at = (w: number) => (w - 1) / (MOST - 1);
export function Pace({ beat, thin }: { beat: Game["beat"]; thin: boolean }) {
  const [k, setK] = useState(Math.min(1, beat.length - 1));
  const [w, setW] = useState(10);
  const h = beat[k][2], weeks = Math.max(1, Math.round(h / w));
  /* the day you would see the credits, counted in the browser so it is today's today */
  const [done, setDone] = useState("");
  useEffect(() => { const d = new Date(Date.now() + weeks * 7 * 864e5); setDone(d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })); }, [weeks]);
  return (
    <div className="gpg__p pc" role="group" aria-labelledby="gpg-time">
      <div className="pc__h">
        <h3 id="gpg-time">How long will it take you?</h3>
        <p aria-live="polite"><b>{weeks} {weeks === 1 ? "week" : "weeks"}</b><small>{done ? `Credits around ${done}` : "\u00a0"}</small></p>
      </div>
      <div className="pc__s" role="group" aria-label="How you play">{beat.map(([l, note, n], i) => <button key={l} type="button" aria-pressed={i === k} title={note} onClick={() => setK(i)}><span>{PACE_NAME[l] ?? l}</span><b>{n}<small>h</small></b></button>)}</div>
      <div className="pc__w"><label htmlFor="gpg-w">Hours a week</label>
      <div className="pc__t" style={{ ["--p" as string]: at(w) }}>
        {/* the bar's own numbers, until the disc comes near them */}
        {[10, 20, 30, MOST].map((x) => <span key={x} aria-hidden="true" className={x > w + 5 ? undefined : "is-off"} style={{ ["--x" as string]: at(x) }}>{x}</span>)}
        <i aria-hidden="true" />
        <input id="gpg-w" type="range" min={1} max={MOST} value={w} aria-valuetext={`${w} ${w === 1 ? "hour" : "hours"} a week`} onChange={(e) => setW(Number(e.target.value))} />
        <output htmlFor="gpg-w" aria-hidden="true">{w}</output>
      </div></div>
      {thin && <small className="qk__n">From only a few players so far.</small>}
    </div>
  );
}
/* The strip under the hero: trailers first, then pictures, one frame each; arrows page it on a desktop */
export function Media({ items, name, strip = true }: { items: Game["media"]; name: string; strip?: boolean }) {
  const [at, setAt] = useState(-1);
  const [edge, setEdge] = useState({ s: true, e: false });
  const box = useRef<HTMLDialogElement>(null), row = useRef<HTMLDivElement>(null);
  const look = useCallback(() => { const r = row.current; if (r) setEdge({ s: r.scrollLeft < 8, e: r.scrollLeft + r.clientWidth > r.scrollWidth - 8 }); }, []);
  useEffect(() => { look(); addEventListener("resize", look); return () => removeEventListener("resize", look); }, [look]);
  const page = (d: number) => row.current?.scrollBy({ left: d * row.current.clientWidth * .8, behavior: "smooth" });
  const go = useCallback((n: number) => setAt((n + items.length) % items.length), [items.length]);
  useEffect(() => { if (at >= 0 && !box.current?.open) { box.current?.showModal(); box.current?.querySelector<HTMLElement>(".gpg__lc [aria-label=Close]")?.focus(); } }, [at]);
  useEffect(() => { const f = () => setAt(0); addEventListener("tp:trailer", f); return () => removeEventListener("tp:trailer", f); }, []);
  /* the page's frame and its thumbnails open the gallery on a picture of their choosing */
  useEffect(() => { const f = (e: Event) => setAt(Math.max(0, Math.min(items.length - 1, Number((e as CustomEvent).detail) || 0))); addEventListener("tp:media", f); return () => removeEventListener("tp:media", f); }, [items.length]);
  const m = items[at];
  return (
    <>
      {strip && <div className="gs">
        <div className="gs__l" ref={row} onScroll={look}>{items.map((x, i) => (
          <button key={x.src} className="gs__t" type="button" aria-label={x.video ? `Play ${name} trailer` : `${name}, picture ${i + 1} of ${items.length}`} onClick={() => setAt(i)}>
            <img src={x.thumb} alt="" loading={i < 4 ? undefined : "lazy"} referrerPolicy="no-referrer" />
            {x.video && <span className="gs__v"><i><Icon n="play" /></i>Trailer</span>}
          </button>
        ))}</div>
        {!edge.s && <button className="gs__ar gs__ar--l" type="button" aria-label="Earlier pictures" onClick={() => page(-1)}><Icon n="chevl" /></button>}
        {!edge.e && <button className="gs__ar gs__ar--r" type="button" aria-label="More pictures" onClick={() => page(1)}><Icon n="chevr" /></button>}
      </div>}
      <dialog className="gpg__lb" ref={box} aria-label={`${name} pictures and trailers`} onClose={() => setAt(-1)}
        onClick={(e) => { if (e.target === box.current) box.current?.close(); }}
        onKeyDown={(e) => { if (e.key === "ArrowLeft") go(at - 1); if (e.key === "ArrowRight") go(at + 1); }}>
        {m && <>
          <div className="gpg__lv">{m.video ? <iframe key={m.video} src={`https://www.youtube-nocookie.com/embed/${m.video}?autoplay=1&rel=0`} title={`${name} trailer`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /> : <img src={m.src} alt={`${name}, picture ${at + 1}`} referrerPolicy="no-referrer" />}</div>
          <div className="gpg__lc">
            <span>{at + 1} of {items.length}</span>
            <button className="iconbtn" type="button" aria-label="Previous" onClick={() => go(at - 1)}><Icon n="chevl" /></button>
            <button className="iconbtn" type="button" aria-label="Next" onClick={() => go(at + 1)}><Icon n="chevr" /></button>
            <button className="iconbtn" type="button" aria-label="Close" onClick={() => box.current?.close()}><Icon n="x" /></button>
          </div>
        </>}
      </dialog>
    </>
  );
}

