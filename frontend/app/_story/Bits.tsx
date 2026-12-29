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
    <div className="bmenu" ref={box}>
      <button ref={btn} className="pill" type="button" aria-expanded={user === "member" ? open : undefined} aria-haspopup={user === "member" ? "true" : "dialog"} onClick={() => (user === "member" ? setOpen(!open) : setGate(true))}>{word ?? "Add to library"}<span className="disc" aria-hidden="true" /></button>
      {open && <div className="bmenu__p">{STATUS.map(([k, l]) => <button key={k} type="button" aria-pressed={st === k} onClick={() => { void shelve(slug, st === k ? null : { status: k }, name); setOpen(false); btn.current?.focus(); }}>{l}</button>)}</div>}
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
    <div className="bmenu" ref={box}>
      <button className="ax__b" type="button" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n="share" /><span>Share</span></button>
      {open && <div className="bmenu__p">{L.map(([n, h]) => <a key={n} href={h} target="_blank" rel="noopener noreferrer">{n}</a>)}<button type="button" onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1600); } catch { say(`Copying is blocked here. The address is ${url}`, "bad"); } }}>{done ? "Copied" : "Copy link"}</button></div>}
    </div>
  );
}

/* Beside the byline: share. A thin line under the header shows how far the reader is.
   For a member the API keeps how far down an article they got, which the Backlog Advisor reads. Guides are not kept. */
export function Tools({ slug, url, title, track }: { slug: string; url: string; title: string; track: boolean }) {
  const { user, ready } = useSession(), member = ready && user === "member" && track, at = `/articles/${encodeURIComponent(slug)}`;
  const fill = useRef<HTMLElement>(null), sent = useRef(0);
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

/* What the stored text cannot do for itself: the ad units go into the places lib/article.ts left for them, a post from X says
   how tall it is once it has drawn itself, and a video's player comes when its picture is pressed */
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
    /* YouTube answers for a picture it does not have with a grey one 120 wide: the size every video has stands in, or none */
    const poster = (i: HTMLImageElement) => {
      if (!i.naturalWidth || i.naturalWidth > 120) return;
      const id = /\/vi(?:_webp)?\/([\w-]{11})\//.exec(i.src)?.[1];
      i.parentElement?.querySelector("source")?.remove();
      if (i.src.endsWith("/hqdefault.jpg") || !id) i.remove(); else i.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    };
    document.querySelectorAll<HTMLImageElement>(".prose .yt img").forEach((i) => { i.addEventListener("load", () => poster(i)); if (i.complete) poster(i); });
    const play = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.<HTMLAnchorElement>(".prose a.yt[data-film]");
      if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const box = document.createElement("div"), f = document.createElement("iframe");
      box.className = "yt"; f.title = "YouTube video"; f.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture"; f.allowFullscreen = true; f.src = a.dataset.film!;
      box.append(f); a.replaceWith(box); f.focus();
    };
    document.addEventListener("click", play);
    return () => { removeEventListener("message", size); document.removeEventListener("click", play); };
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

