"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSession } from "@/components/Session";
import { send, store } from "@/lib/client";

const DONE = "techplay.gta.done";
/* How many of each kind are found: written by the map and by the account, read by the hub */
export const GOT = "techplay.gta.got";
/* Ticks the account has not confirmed yet, and whose ticks this browser holds */
const WAIT = "techplay.gta.wait", OWNER = "techplay.gta.owner";
type P = { done: Set<string>; flip: (k: string) => void; kinds: Record<string, number> | null };
const Ctx = createContext<P>({ done: new Set(), flip: () => {}, kinds: null });
export const useDone = () => useContext(Ctx);

const read = <T,>(k: string, none: T): T => { try { return (JSON.parse(store.get(k) ?? "null") as T) ?? none; } catch { return none; } };

/* GTA VI is out (19 November 2026), so the hub is a companion to a game people are playing: places visited, cars driven and
   weapons used are ticked off. The browser keeps them for everybody; a member's go to their account as well (/gta6/progress,
   since 29 December 2026), so a phone beside the console and a computer show the same list.
   Only changes are sent. A tick waits in this browser until the account has confirmed it, which is why closing the page or
   losing the connection costs nothing. What a guest had ticked joins the account they sign in to; what belongs to one member
   never joins another's. */
export function DoneHost({ children }: { children: ReactNode }) {
  const { user, ready, account } = useSession(), id = ready && user === "member" && account?.id ? String(account.id) : null;
  const [done, setDone] = useState<Set<string>>(new Set()), [kinds, setKinds] = useState<P["kinds"]>(null);
  const wait = useRef<Record<string, boolean>>({}), at = useRef<Set<string>>(done), who = useRef<string | null>(null), busy = useRef(false), timer = useRef(0);

  const put = useCallback((n: Set<string>) => { at.current = n; setDone(n); store.set(DONE, JSON.stringify([...n])); }, []);
  const hold = (w: Record<string, boolean>) => { wait.current = w; store.set(WAIT, JSON.stringify(w)); };

  const sync = useCallback(async () => {
    const me = who.current;
    if (!me || busy.current) return;
    busy.current = true;
    const sent = { ...wait.current }, add = Object.keys(sent).filter((k) => sent[k]), remove = Object.keys(sent).filter((k) => !sent[k]);
    try {
      const r = await send("/gta6/progress", add.length + remove.length ? { method: "POST", body: { add, remove }, quiet: true } : { quiet: true }), d = r?.data;
      if (who.current !== me || !Array.isArray(d?.done)) return;
      /* what was ticked while this was on its way stays on top of the answer */
      const left = Object.fromEntries(Object.entries(wait.current).filter(([k, v]) => sent[k] !== v)), n = new Set<string>(d.done);
      for (const [k, v] of Object.entries(left)) { if (v) n.add(k); else n.delete(k); }
      hold(left); put(n); setKinds(d.kinds ?? {}); store.set(GOT, JSON.stringify(d.kinds ?? {}));
      if (Object.keys(left).length) timer.current = window.setTimeout(() => void sync(), 800);
    } catch { /* it stays in WAIT and goes with the next tick or the next visit */ } finally { busy.current = false; }
  }, [put]);

  useEffect(() => { wait.current = read(WAIT, {}); put(new Set(read<string[]>(DONE, []))); }, [put]);

  useEffect(() => {
    who.current = id;
    if (!id) return;
    const owner = store.get(OWNER);
    if (owner && owner !== id) { hold({}); put(new Set()); store.del(GOT); }
    if (!owner) hold({ ...Object.fromEntries([...at.current].map((k) => [k, true])), ...wait.current });
    store.set(OWNER, id);
    void sync();
    return () => clearTimeout(timer.current);
  }, [id, put, sync]);

  const flip = useCallback((k: string) => {
    const n = new Set(at.current), on = !n.has(k);
    if (on) n.add(k); else n.delete(k);
    put(n); hold({ ...wait.current, [k]: on });
    if (who.current) { clearTimeout(timer.current); timer.current = window.setTimeout(() => void sync(), 800); }
  }, [put, sync]);

  const v = useMemo(() => ({ done, flip, kinds }), [done, flip, kinds]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

/* A guest is told where their ticks are kept; a member's are simply kept */
export function Keep() {
  const { user, ready } = useSession(), [back, setBack] = useState("");
  useEffect(() => setBack(encodeURIComponent(location.pathname + location.search)), []);
  if (!ready || user === "member") return null;
  return <p className="gkeep">Kept in this browser. <a href={`/login${back ? `?redirect=${back}` : ""}`}>Sign in</a> to have your progress on every device.</p>;
}
