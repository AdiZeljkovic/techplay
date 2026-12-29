"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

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
