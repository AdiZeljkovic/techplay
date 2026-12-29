"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { SITE } from "@/lib/api";

const DONE = "techplay.gta.done";
/* How many of each kind are found: written by the map, read by the hub */
export const GOT = "techplay.gta.got";
type P = { done: Set<string>; flip: (k: string) => void };
const Ctx = createContext<P>({ done: new Set(), flip: () => {} });
export const useDone = () => useContext(Ctx);

/* GTA VI is out (19 November 2026), so the hub is a companion to a game people are playing:
   places visited, cars driven and weapons used are ticked off and kept in this browser. */
export function DoneHost({ children }: { children: ReactNode }) {
  const [done, setDone] = useState<Set<string>>(new Set());

  useEffect(() => {
    try { setDone(new Set(JSON.parse(localStorage.getItem(DONE) ?? "[]"))); } catch { /* private mode */ }
  }, []);

  const flip = useCallback((k: string) => setDone((d) => {
    const n = new Set(d); if (n.has(k)) n.delete(k); else n.add(k);
    try { localStorage.setItem(DONE, JSON.stringify([...n])); } catch { /* private mode */ }
    return n;
  }), []);
  const v = useMemo(() => ({ done, flip }), [done, flip]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

const TABS = [["Map", "/gta6/map"], ["Characters", "/gta6/characters"], ["Vehicles", "/gta6/vehicles"], ["Weapons", "/gta6/weapons"], ["Facts and FAQ", "/gta6/everything-we-know"]];

export function Tabs({ at }: { at: string }) {
  return (
    <nav className="vc__tabs wrap" aria-label="GTA 6 Hub">
      <a className="vc__home" href={`${SITE}/gta6`} aria-current={at === "/gta6" ? "page" : undefined}><img src="/gta6/logo.png" alt="GTA 6 Hub" width={49} height={40} /></a>
      {TABS.map(([l, h]) => <a key={h} href={SITE + h} aria-current={at.startsWith(h) ? "page" : undefined}>{l}</a>)}
    </nav>
  );
}
