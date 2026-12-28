"use client";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";

/* The seven shelf statuses and their colours. The shelf is the member's own library: the session reads it once
   (/collection/index) and every change goes through shelve, which shows it at once and puts it back if the server says no. */
export const STATUS = [["playing", "Playing", "#34d399"], ["replaying", "Replaying", "#2dd4bf"], ["played", "Played", "#fbbf24"], ["backlog", "Backlog", "#60a5fa"], ["completed", "Completed", "#22c55e"], ["wishlist", "Wishlist", "#f472b6"], ["dropped", "Dropped", "#9ca3af"]] as const;
/* soon: not out yet, or no date at all */
export type Seed = { slug: string; name: string; cover?: string; soon?: boolean };

const NONE: Record<string, string> = {};
/* slug to status, empty for a guest */
export function useShelf(): Record<string, string> { const { user, lib } = useSession(); return user === "member" ? lib : NONE; }
export const statusOf = (s?: string) => STATUS.find((x) => x[0] === s);
/* Nobody has finished or dropped a game that is not out: as on production, it can be wanted, queued, or played in early access */
const AHEAD = new Set(["playing", "backlog", "wishlist"]);

/* One game's place on the shelf, and the way to change it. busy while the server has not answered yet. */
export function usePut(g: Seed) {
  const { shelve } = useSession(), cur = statusOf(useShelf()[g.slug]);
  const [busy, setBusy] = useState(false);
  const put = async (s: string | null) => {
    if (busy) return false;
    setBusy(true);
    try { return await shelve(g.slug, s ? { status: s } : null, g.name); } finally { setBusy(false); }
  };
  return { cur, put, busy };
}

/* A popover sits in the top layer, so a shelf row can't clip it and it works inside the quick look too */
export function Pop({ from, label, onShut, children }: { from: RefObject<HTMLButtonElement | null>; label: string; onShut: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!, r = from.current!.getBoundingClientRect();
    el.showPopover();
    const h = el.offsetHeight, w = el.offsetWidth;
    el.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.right - w))}px`;
    el.style.top = `${r.bottom + h + 12 > innerHeight ? Math.max(12, r.top - h - 8) : r.bottom + 8}px`;
    el.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    const shut = (e: Event) => { if (!el.contains(e.target as Node)) el.hidePopover(); };
    addEventListener("scroll", shut, { passive: true, capture: true });
    return () => removeEventListener("scroll", shut, { capture: true });
  }, [from]);
  return <div ref={box} className="shm" popover="auto" role="dialog" aria-label={label} onToggle={(e) => { if ((e as unknown as { newState: string }).newState === "closed") { onShut(); from.current?.focus({ preventScroll: true }); } }}>{children}</div>;
}
/* What a guest reads in the place of the choices. The links bring them back here (Session). */
export const Join = ({ title, text }: { title: string; text: string }) => (
  <div className="shm__g"><b>{title}</b><p>{text}</p><div className="pop__a"><a className="cmd cmd--sm" href="/register">Join TechPlay</a><a className="btn" href="/login">Sign in</a></div></div>
);

export function ShelfBtn({ g, kind = "tile" }: { g: Seed; kind?: "tile" | "bar" | "icon" | "pill" }) {
  const { user } = useSession(), { cur, put, busy } = usePut(g);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), was = useRef(false);
  const pick = (s: string | null, el: HTMLElement) => { el.closest<HTMLElement>(".shm")?.hidePopover(); if (s !== (cur?.[0] ?? null)) void put(s); };
  const label = cur ? `${g.name}: ${cur[1]}. Change` : `Add ${g.name} to your shelf`;
  return (
    <>
      <button ref={btn} className={kind === "pill" ? "pill shb3" : kind === "bar" ? "btn shb2" : `shb${cur ? " is-on" : ""}`} type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} aria-busy={busy} aria-disabled={busy}
        onPointerDown={() => { was.current = open; }}
        onClick={(e) => { e.stopPropagation(); if (busy) return; if (was.current) { was.current = false; return; } setOpen(true); }}>
        {kind === "pill" ? <>{cur && <i style={{ background: cur[2] }} />}{cur ? cur[1] : "Add to shelf"}<span className="disc" aria-hidden="true" /></>
          : kind !== "bar" ? <Icon n={cur ? "check" : "plus"} /> : <>{cur ? <i style={{ background: cur[2] }} /> : <Icon n="plus" />}{cur ? cur[1] : "Add to shelf"}</>}
      </button>
      {open && (
        <Pop from={btn} label={`Shelf for ${g.name}`} onShut={() => setOpen(false)}>
          {user === "guest" ? <Join title={`Keep track of ${g.name}`} text="Your shelf holds what you play, finish and want next. It takes a free account." /> : (
            <>
              {STATUS.filter(([v]) => !g.soon || AHEAD.has(v) || cur?.[0] === v).map(([v, l, c]) => <button key={v} type="button" aria-pressed={cur?.[0] === v} onClick={(e) => pick(v, e.currentTarget)}><i style={{ background: c }} />{l}</button>)}
              {cur && <button className="shm__x" type="button" onClick={(e) => pick(null, e.currentTarget)}>Remove from shelf</button>}
            </>
          )}
        </Pop>
      )}
    </>
  );
}