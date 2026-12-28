"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useSession } from "@/components/Session";
import { SITE } from "@/lib/api";
import { OWNER } from "./owner";

export const nf = (n: number) => n.toLocaleString("en-GB");
export { rankImg as rankArt, rankTitle } from "@/lib/ranks";
export const useOwner = (u: string) => useSession().user === "member" && u === OWNER;
export const firstName = (p: any) => p.user.display_name?.split(" ")[0] ?? p.user.username;

/* What the whole game shares: the sound, and the sample wallet that a claim or a cleared quest pays into */
export type Run = { play: (f: number, loud?: number) => void; xp: number; pay: (xp: number, label: string) => void };
export const RunCtx = createContext<Run>({ play: () => {}, xp: 0, pay: () => {} });
export const useRun = () => useContext(RunCtx);

/* Keys for one screen. Inputs keep their keys, and an open dialog owns the keyboard. */
export function useKeys(map: Record<string, (e: KeyboardEvent) => void>, on = true) {
  const live = useRef(map); live.current = map;
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const f = live.current[e.key] ?? live.current[e.key.toLowerCase()];
      if (f) f(e);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [on]);
}

/* A cursor over a grid, the way a controller moves through an inventory */
export function useCursor(n: number, grid: RefObject<HTMLElement | null>, on = true) {
  const [i, setI] = useState(0), { play } = useRun(), moved = useRef(false);
  const go = (d: number) => { const v = Math.max(0, Math.min(n - 1, i + d)); if (v !== i) { moved.current = true; setI(v); play(520); } };
  const cols = () => grid.current ? getComputedStyle(grid.current).gridTemplateColumns.split(" ").length : 1;
  const stop = (f: () => void) => (e: KeyboardEvent) => { e.preventDefault(); f(); };
  useKeys({ ArrowLeft: stop(() => go(-1)), ArrowRight: stop(() => go(1)), ArrowUp: stop(() => go(-cols())), ArrowDown: stop(() => go(cols())) }, on);
  useEffect(() => { if (i >= n && n > 0) setI(n - 1); }, [n, i]);
  useEffect(() => { if (!moved.current) return; moved.current = false; grid.current?.querySelector<HTMLElement>(".is-cur")?.scrollIntoView({ block: "nearest" }); }, [i, grid]);
  return { i: Math.min(i, Math.max(0, n - 1)), setI, go, cols };
}

/* The handheld's screen (Collection, Timeline): the game's picture whole in a frame, and under it, off the picture, what it is.
   Covers come in every shape, so the picture is measured: a wide one fills the frame, a tall or square one stands whole on
   the dark ground. Nothing is cropped to half a title. */
export function Shot({ src, tag, name }: { src?: string | null; tag: ReactNode; name: string }) {
  const ref = useRef<HTMLImageElement>(null), [fit, setFit] = useState<{ src: string; wide: boolean } | null>(null);
  useEffect(() => {
    const i = ref.current; if (!i || !src) return;
    const f = () => setFit({ src, wide: i.naturalWidth > i.naturalHeight * 1.3 });
    if (i.complete && i.naturalWidth) f(); else { i.addEventListener("load", f, { once: true }); return () => i.removeEventListener("load", f); }
  }, [src]);
  return (
    <div className="pcl__ih">
      <span className="pcl__pic">{src ? <img key={src} ref={ref} className={fit?.src === src ? (fit.wide ? "is-wide" : "is-cover") : undefined} src={src} alt="" referrerPolicy="no-referrer" /> : <i />}</span>
      <p className="pcl__tag"><i aria-hidden="true" />{tag}</p>
      <h2>{name}</h2>
    </div>
  );
}

export function Actions({ p, onShare, slim }: { p: any; onShare: () => void; slim?: boolean }) {
  const u = p.user.username, own = useOwner(u), { user } = useSession(), [asked, setAsked] = useState(p.friend_status === "pending");
  const link = <button type="button" className="pill" onClick={onShare}>Share<span className="disc" aria-hidden="true" /></button>;
  if (own) return <div className="sv__do"><a className="pill" href={`${SITE}/settings`}>Edit profile<span className="disc" aria-hidden="true" /></a>{!slim && <><a className="btn sv__b" href={`${SITE}/settings?section=privacy`}>Privacy</a><a className="btn sv__b" href={`${SITE}/settings?section=connections`}>Connect</a></>}{link}</div>;
  if (user === "member") return <div className="sv__do"><button type="button" className="pill" disabled={asked} onClick={() => setAsked(true)}>{asked ? "Request sent" : "Add friend"}<span className="disc" aria-hidden="true" /></button><a className="pill" href={`#chat=${encodeURIComponent(p.user.display_name || p.user.name || u)}`}>Message<span className="disc" aria-hidden="true" /></a>{link}</div>;
  return <div className="sv__do"><a className="pill" href={`${SITE}/login`}>Sign in to connect<span className="disc" aria-hidden="true" /></a>{link}</div>;
}

export const SampleNote = ({ u }: { u: string }) => useOwner(u) ? <p className="sv__note">Streak and quests need your sign-in, so here they are a sample. Everything else is your real account.</p> : null;
