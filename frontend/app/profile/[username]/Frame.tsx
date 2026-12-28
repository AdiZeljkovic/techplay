"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useSession } from "@/components/Session";
import { SITE } from "@/lib/api";
import { refresh, say, send, useApi, why } from "@/lib/client";
import { profilePath } from "@/lib/profile";

export const nf = (n: number) => n.toLocaleString("en-GB");
export { rankImg as rankArt, rankTitle } from "@/lib/ranks";
export const firstName = (p: any) => p.user.display_name?.split(" ")[0] ?? p.user.username;

/* The member whose session this is; null for a guest and until it is known */
export function useViewer(): string | null { const s = useSession(); return s.user === "member" ? s.account?.username ?? s.me?.username ?? null : null; }
export const useOwner = (u: string) => useViewer()?.toLowerCase() === u.toLowerCase();

/* True when this browser must read the profile itself: the owner, whose shelf changes under them, and anyone let into a
   friends-only profile, which the server cannot open. */
export const LiveCtx = createContext(false);
export function useRead<T = any>(path: string, seed: T | undefined, pick: (r: any) => T = (r) => r?.data) {
  const live = useContext(LiveCtx), r = useApi<any>(live ? path : null);
  return { data: r.data !== undefined ? pick(r.data) : seed, wait: live && r.loading && seed === undefined, reload: r.reload };
}
/* A part that is not here yet, or did not come */
export const Blank = ({ wait, reload }: { wait: boolean; reload: () => unknown }) => <p className="sv__none" role="status">{wait ? "Loading." : <>This part did not load. <button type="button" className="sv__tx" onClick={() => void reload()}>Try again</button></>}</p>;

/* What the whole game shares: the sound */
export type Run = { play: (f: number, loud?: number) => void };
export const RunCtx = createContext<Run>({ play: () => {} });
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

/* What stands between the viewer and this player, and the one thing to do about it: ask, wait, or answer. A friend needs nothing here. */
export function useFriend(p: any) {
  const u = p.user, is = String(p.friend_status ?? "none"), [at, setAt] = useState<string | null>(null), [busy, setBusy] = useState(false), state = at ?? is;
  useEffect(() => setAt(null), [is]);
  const run = async (path: string, to: string, done: string, body?: unknown) => {
    setBusy(true);
    try { await send(path, { method: "POST", body }); setAt(to); say(done); }
    /* a refusal usually means the other side moved first; the read below says how things stand */
    catch (e) { say(why(e), "bad"); }
    finally { setBusy(false); void refresh(profilePath(u.username)); void refresh("/social"); void refresh("/friends"); }
  };
  return { state, busy, ask: () => run("/friends/request", "pending", "Friend request sent.", { username: u.username }), accept: () => run(`/friends/accept/${u.id}`, "accepted", `You and ${firstName(p)} are friends now.`), decline: () => run(`/friends/decline/${u.id}`, "none", "Request declined.") };
}
export function Friend({ f }: { f: ReturnType<typeof useFriend> }) {
  const disc = <span className="disc" aria-hidden="true" />;
  if (f.state === "accepted" || f.state === "self") return null;
  if (f.state === "incoming") return <><button type="button" className="pill" disabled={f.busy} onClick={f.accept}>Accept request{disc}</button><button type="button" className="btn sv__b" disabled={f.busy} onClick={f.decline}>Decline</button></>;
  return <button type="button" className="pill" disabled={f.busy || f.state === "pending"} onClick={f.ask}>{f.state === "pending" ? "Request sent" : f.busy ? "Sending" : "Add friend"}{disc}</button>;
}

export function Actions({ p, onShare }: { p: any; onShare: () => void }) {
  const u = p.user.username, own = useOwner(u), { user } = useSession(), f = useFriend(p);
  const link = <button type="button" className="pill" onClick={onShare}>Share<span className="disc" aria-hidden="true" /></button>;
  if (own) return <div className="sv__do"><a className="pill" href={`${SITE}/settings`}>Edit profile<span className="disc" aria-hidden="true" /></a>{link}</div>;
  if (user === "member") return <div className="sv__do"><Friend f={f} /><a className="pill" href={`#chat=${encodeURIComponent(u)}`}>Message<span className="disc" aria-hidden="true" /></a>{link}</div>;
  return <div className="sv__do"><a className="pill for-guest" href={`${SITE}/login`}>Sign in to connect<span className="disc" aria-hidden="true" /></a>{link}</div>;
}
