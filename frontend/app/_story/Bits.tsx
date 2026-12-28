"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { InArticleAd } from "@/components/ads/AdSense";
import { Gate, useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { say, send, useApi, why } from "@/lib/client";

const STATUS: [string, string][] = [["playing", "Playing"], ["completed", "Completed"], ["backlog", "Backlog"], ["wishlist", "Wishlist"]];
const away = (el: HTMLElement | null, off: () => void) => {
  const c = (e: MouseEvent) => { if (!el?.contains(e.target as Node)) off(); };
  const k = (e: KeyboardEvent) => { if (e.key === "Escape") off(); };
  document.addEventListener("click", c); document.addEventListener("keydown", k);
  return () => { document.removeEventListener("click", c); document.removeEventListener("keydown", k); };
};

/* The game on the member's own shelf. Pressing the status it has takes it off. */
export function Library({ slug, name }: { slug: string; name: string }) {
  const { user, lib, shelve } = useSession();
  const [open, setOpen] = useState(false);
  const [gate, setGate] = useState(false);
  const st = lib[slug], word = STATUS.find(([k]) => k === st)?.[1] ?? (st ? st[0].toUpperCase() + st.slice(1) : null);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => (open ? away(box.current, () => setOpen(false)) : undefined), [open]);
  const shut = useCallback((refocus: boolean) => { setGate(false); if (refocus) btn.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="lm" ref={box}>
      <button ref={btn} className="pill" type="button" aria-expanded={user === "member" ? open : undefined} aria-haspopup={user === "member" ? "true" : "dialog"} onClick={() => (user === "member" ? setOpen(!open) : setGate(true))}>{word ?? "Add to library"}<span className="disc" aria-hidden="true" /></button>
      {open && <div className="lm__p">{STATUS.map(([k, l]) => <button key={k} type="button" aria-pressed={st === k} onClick={() => { void shelve(slug, st === k ? null : { status: k }, name); setOpen(false); btn.current?.focus(); }}>{l}</button>)}</div>}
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
      {open && <div className="lm__p">{L.map(([n, h]) => <a key={n} href={h} target="_blank" rel="noopener noreferrer">{n}</a>)}<button type="button" onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1600); } catch { say(`Copying is blocked here. The address is ${url}`, "bad"); } }}>{done ? "Copied" : "Copy link"}</button></div>}
    </div>
  );
}

/* Beside the byline: save and share. A thin line under the header shows how far the reader is.
   For a member the API keeps both: the reading list, and how far down the page they got, which is what "Continue reading" goes by.
   A guide has neither (they are kept for articles), so it only gets Share. */
export function Tools({ slug, url, title, save }: { slug: string; url: string; title: string; save: boolean }) {
  const { user, ready } = useSession(), member = ready && user === "member" && save, at = `/articles/${encodeURIComponent(slug)}`;
  const fill = useRef<HTMLElement>(null), sent = useRef(0), [busy, setBusy] = useState(false);
  const { data, put } = useApi<{ data: { bookmarked: boolean; progress?: number } }>(member ? `${at}/bookmark` : null), saved = !!data?.data?.bookmarked;
  const flip = async () => {
    setBusy(true); put((d) => ({ data: { ...d?.data, bookmarked: !saved } }));
    try { const r = await send(`${at}/bookmark`, { method: "POST" }); put((d) => ({ data: { ...d?.data, bookmarked: !!r?.data?.bookmarked } })); say(r?.message ?? (r?.data?.bookmarked ? "Saved to your reading list" : "Removed from your reading list")); }
    catch (e) { put((d) => ({ data: { ...d?.data, bookmarked: saved } })); say(why(e), "bad"); }
    setBusy(false);
  };
  /* Sent once for every ten per cent gained. The API only ever moves it forward, and a miss is not worth a word to somebody reading */
  useEffect(() => {
    if (!member) return;
    let f = 0;
    const read = () => { f = 0; const h = document.documentElement.scrollHeight - innerHeight, p = h > 0 ? Math.min(100, Math.round((scrollY / h) * 100)) : 0; if (p < 5 || p < sent.current + 10) return; sent.current = p; send(`${at}/progress`, { method: "PUT", body: { progress: p }, quiet: true }).catch(() => {}); };
    const on = () => { f ||= requestAnimationFrame(read); };
    addEventListener("scroll", on, { passive: true });
    return () => { removeEventListener("scroll", on); cancelAnimationFrame(f); };
  }, [member, at]);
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
      {save && <button className="ax__b for-member" type="button" aria-pressed={saved} disabled={busy || !data} onClick={() => void flip()}><Icon n="save" /><span>{saved ? "Saved" : "Save"}</span></button>}
      <Share url={url} title={title} />
      <span className="ax__p" aria-hidden="true"><i ref={fill} /></span>
    </div>
  );
}

/* The answer is kept per member (GuideController::vote). The same answer twice takes it back */
export function Helpful({ slug }: { slug: string }) {
  const { user, ready } = useSession(), path = `/guides/${encodeURIComponent(slug)}/vote`;
  const { data, put } = useApi<{ data: { user_vote: boolean | null } }>(ready && user === "member" ? path : null), v = data?.data?.user_vote ?? null, [busy, setBusy] = useState(false);
  const vote = async (x: boolean) => {
    setBusy(true); put({ data: { user_vote: v === x ? null : x } });
    try { const r = await send(path, { method: "POST", body: { is_helpful: x } }); put({ data: { user_vote: r?.data?.user_vote ?? null } }); } catch (e) { put({ data: { user_vote: v } }); say(why(e), "bad"); }
    setBusy(false);
  };
  const [gate, setGate] = useState(false);
  const last = useRef<HTMLButtonElement | null>(null);
  const shut = useCallback((refocus: boolean) => { setGate(false); if (refocus) last.current?.focus({ preventScroll: true }); }, []);
  const cast = (x: boolean, b: HTMLButtonElement) => { last.current = b; if (user === "member") void vote(x); else setGate(true); };
  return (
    <section className="hp" aria-labelledby="h-hp">
      <h2 id="h-hp">Was this guide helpful?</h2>
      <div>
        <button className="btn" type="button" aria-pressed={v === true} disabled={busy} onClick={(e) => cast(true, e.currentTarget)}>Yes</button>
        <button className="btn" type="button" aria-pressed={v === false} disabled={busy} onClick={(e) => cast(false, e.currentTarget)}>No</button>
      </div>
      <p aria-live="polite">{v === null ? "It tells the editors which guides to keep up to date." : "Thanks. Press it again to take it back."}</p>
      {gate && last.current && <Gate name="this guide" from={last.current} onClose={shut} title="Rate this guide" text="It tells the editors which guides to keep up to date. It takes a free account." />}
    </section>
  );
}

/* The article's own video plays in the frame its picture stands in. A host that cannot be framed here opens beside it. */
export function Film({ href, src, title }: { href: string; src: string | null; title: string }) {
  const [on, setOn] = useState(false), disc = <span className="disc" aria-hidden="true" />;
  if (!src) return <a className="pill syvid" href={href} target="_blank" rel="noopener noreferrer">Watch video{disc}</a>;
  return on ? <iframe className="syfilm" src={src} title={`Video: ${title}`} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen /> : <button type="button" className="pill syvid" onClick={() => setOn(true)}>Watch video{disc}</button>;
}

/* What the stored text cannot do for itself: the ad units go into the places lib/article.ts left for them, and a post from X says
   how tall it is once it has drawn itself */
export function InText() {
  const [at, setAt] = useState<Element[]>([]);
  useEffect(() => {
    setAt([...document.querySelectorAll(".prose [data-ad]")]);
    const size = (e: MessageEvent) => {
      if (e.origin !== "https://platform.twitter.com") return;
      try {
        const m = (typeof e.data === "string" ? JSON.parse(e.data) : e.data)?.["twttr.embed"], h = Number(m?.params?.[0]?.height);
        if (h > 0) document.querySelectorAll<HTMLIFrameElement>(".prose .em--x iframe").forEach((f) => { if (f.contentWindow === e.source) f.style.height = `${h}px`; });
      } catch { /* somebody else's message */ }
    };
    addEventListener("message", size);
    return () => removeEventListener("message", size);
  }, []);
  return <>{at.map((el, i) => createPortal(<InArticleAd />, el, i))}</>;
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

