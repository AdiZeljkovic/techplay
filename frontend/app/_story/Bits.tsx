"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Gate, useSession } from "@/components/Session";
import { Icon } from "@/components/ui";

const STATUS = ["Playing", "Completed", "Backlog", "Wishlist"];
const away = (el: HTMLElement | null, off: () => void) => {
  const c = (e: MouseEvent) => { if (!el?.contains(e.target as Node)) off(); };
  const k = (e: KeyboardEvent) => { if (e.key === "Escape") off(); };
  document.addEventListener("click", c); document.addEventListener("keydown", k);
  return () => { document.removeEventListener("click", c); document.removeEventListener("keydown", k); };
};

/* The real statuses of the portal's library. Prototype: the choice stays on this page. */
export function Library({ name }: { name: string }) {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [gate, setGate] = useState(false);
  const [st, setRaw] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => (open ? away(box.current, () => setOpen(false)) : undefined), [open]);
  /* The bar and the side card show the same choice */
  useEffect(() => { const f = (e: Event) => setRaw((e as CustomEvent).detail); addEventListener("tp:lib", f); return () => removeEventListener("tp:lib", f); }, []);
  const setSt = (s: string | null) => dispatchEvent(new CustomEvent("tp:lib", { detail: s }));
  const shut = useCallback((refocus: boolean) => { setGate(false); if (refocus) btn.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="lm" ref={box}>
      <button ref={btn} className="pill" type="button" aria-expanded={user === "member" ? open : undefined} aria-haspopup={user === "member" ? "true" : "dialog"} onClick={() => (user === "member" ? setOpen(!open) : setGate(true))}>{st ?? "Add to library"}<span className="disc" aria-hidden="true" /></button>
      {open && <div className="lm__p">{STATUS.map((s) => <button key={s} type="button" aria-pressed={st === s} onClick={() => { setSt(st === s ? null : s); setOpen(false); btn.current?.focus(); }}>{s}</button>)}</div>}
      {gate && btn.current && <Gate name={name} from={btn.current} onClose={shut} title={`Add ${name} to your library`} text="Track what you play, what you finished and what you thought of it. It takes a free account." />}
    </div>
  );
}

function Share({ url, title }: { url: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => (open ? away(box.current, () => setOpen(false)) : undefined), [open]);
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  const L: [string, string][] = [["X", `https://twitter.com/intent/tweet?text=${t}&url=${u}`], ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`], ["Reddit", `https://reddit.com/submit?url=${u}&title=${t}`], ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`], ["WhatsApp", `https://wa.me/?text=${t}%20${u}`]];
  return (
    <div className="lm" ref={box}>
      <button className="ax__b" type="button" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n="share" /><span>Share</span></button>
      {open && <div className="lm__p">{L.map(([n, h]) => <a key={n} href={h} target="_blank" rel="noopener noreferrer">{n}</a>)}<button type="button" onClick={() => { navigator.clipboard?.writeText(url); setDone(true); setTimeout(() => setDone(false), 1600); }}>{done ? "Copied" : "Copy link"}</button></div>}
    </div>
  );
}

/* Beside the byline: save and share. A thin line under the header shows how far the reader is. */
export function Tools({ url, title }: { url: string; title: string }) {
  const fill = useRef<HTMLElement>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const hdr = document.getElementById("hdr"), body = document.querySelector<HTMLElement>(".prose");
    const on = () => {
      hdr?.classList.toggle("is-solid", scrollY > 48);
      if (!body || !fill.current) return;
      const r = body.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * .6 - r.top) / r.height));
      fill.current.style.transform = `scaleX(${p})`;
    };
    on(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);
  return (
    <div className="ax__t">
      <button className="ax__b for-member" type="button" aria-pressed={saved} onClick={() => setSaved(!saved)}><Icon n="save" /><span>{saved ? "Saved" : "Save"}</span></button>
      <Share url={url} title={title} />
      <span className="ax__p" aria-hidden="true"><i ref={fill} /></span>
    </div>
  );
}

export function Helpful() {
  const { user } = useSession();
  const [v, setV] = useState<boolean | null>(null);
  const [gate, setGate] = useState(false);
  const last = useRef<HTMLButtonElement | null>(null);
  const shut = useCallback((refocus: boolean) => { setGate(false); if (refocus) last.current?.focus({ preventScroll: true }); }, []);
  const cast = (x: boolean, b: HTMLButtonElement) => { last.current = b; if (user === "member") setV(v === x ? null : x); else setGate(true); };
  return (
    <section className="hp" aria-labelledby="h-hp">
      <h2 id="h-hp">Was this guide helpful?</h2>
      <div>
        <button className="btn" type="button" aria-pressed={v === true} onClick={(e) => cast(true, e.currentTarget)}>Yes</button>
        <button className="btn" type="button" aria-pressed={v === false} onClick={(e) => cast(false, e.currentTarget)}>No</button>
      </div>
      <p aria-live="polite">{v === null ? "It tells the editors which guides to keep up to date." : "Thanks. Press it again to take it back."}</p>
      {gate && last.current && <Gate name="this guide" from={last.current} onClose={shut} title="Rate this guide" text="It tells the editors which guides to keep up to date. It takes a free account." />}
    </section>
  );
}

/* One viewer for pictures in the text and in the gallery */
export function Zoom() {
  const dlg = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<string[]>([]);
  const [k, setK] = useState(0);
  useEffect(() => {
    const open = (l: string[], i: number) => { setList(l); setK(i); dlg.current?.showModal(); };
    const click = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest?.(".zm");
      if (!b) return;
      const all = [...document.querySelectorAll<HTMLImageElement>(".prose .zm img")];
      open(all.map((i) => i.src), all.indexOf(b.querySelector("img")!));
    };
    const ev = (e: Event) => { const d = (e as CustomEvent).detail; open(d.list, d.k); };
    document.addEventListener("click", click); addEventListener("tp:zoom", ev);
    return () => { document.removeEventListener("click", click); removeEventListener("tp:zoom", ev); };
  }, []);
  const go = (d: number) => setK((k + d + list.length) % list.length);
  return (
    <dialog className="zv" ref={dlg} aria-label="Image viewer" onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
      {list[k] && <img src={list[k]} alt="" />}
      <button className="zv__x" type="button" aria-label="Close" onClick={() => dlg.current?.close()}><Icon n="x" /></button>
      {list.length > 1 && <><button className="rnd zv__p" type="button" aria-label="Previous image" onClick={() => go(-1)}><Icon n="chev" /></button><button className="rnd zv__n" type="button" aria-label="Next image" onClick={() => go(1)}><Icon n="chev" /></button><p className="zv__c">{k + 1} / {list.length}</p></>}
    </dialog>
  );
}

