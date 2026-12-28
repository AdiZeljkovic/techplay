"use client";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { SITE } from "@/lib/api";
import { useAlbum } from "./album";

/* The seven shelf statuses and their colours, as in production's TrackGameButton.
   Prototype only: the shelf lives in this browser, because the prototype never writes to the API. */
export const STATUS = [["playing", "Playing", "#34d399"], ["replaying", "Replaying", "#2dd4bf"], ["played", "Played", "#fbbf24"], ["backlog", "Backlog", "#60a5fa"], ["completed", "Completed", "#22c55e"], ["wishlist", "Wishlist", "#f472b6"], ["dropped", "Dropped", "#9ca3af"]] as const;
export type Seed = { slug: string; name: string; cover?: string };
type Entry = Seed & { status: string };
type Book = Record<string, Entry>;

const KEY = "techplay.shelf", NONE: Book = {};
const subs = new Set<() => void>();
let book: Book = NONE, ready = false;
const load = () => { if (!ready) { ready = true; try { book = JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { /* private mode */ } } return book; };
const listen = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function putShelf(g: Seed, status: string | null) {
  const n = { ...load() };
  if (status) n[g.slug] = { slug: g.slug, name: g.name, cover: g.cover, status }; else delete n[g.slug];
  book = n;
  try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
export function useShelf() {
  const { user } = useSession();
  const b = useSyncExternalStore(listen, load, () => NONE);
  return user === "member" ? b : NONE;
}
export const statusOf = (s?: string) => STATUS.find((x) => x[0] === s);

/* A popover sits in the top layer, so a shelf row can't clip it and it works inside the quick look too */
export function ShelfBtn({ g, kind = "tile" }: { g: Seed; kind?: "tile" | "bar" | "icon" | "pill" }) {
  const { user } = useSession();
  const shelf = useShelf();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), was = useRef(false);
  /* what this browser changed, else what the member's real collection says */
  const album = useAlbum(), cur = statusOf(shelf[g.slug]?.status ?? album.status(g.slug));

  useLayoutEffect(() => {
    if (!open) return;
    const el = box.current!, r = btn.current!.getBoundingClientRect();
    el.showPopover();
    const h = el.offsetHeight, w = el.offsetWidth;
    el.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.right - w))}px`;
    el.style.top = `${r.bottom + h + 12 > innerHeight ? Math.max(12, r.top - h - 8) : r.bottom + 8}px`;
    el.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    const shut = (e: Event) => { if (!el.contains(e.target as Node)) el.hidePopover(); };
    addEventListener("scroll", shut, { passive: true, capture: true });
    return () => removeEventListener("scroll", shut, { capture: true });
  }, [open]);

  const pick = (s: string | null) => { putShelf(g, s); box.current?.hidePopover(); };
  const label = cur ? `${g.name}: ${cur[1]}. Change` : `Add ${g.name} to your shelf`;
  return (
    <>
      <button ref={btn} className={kind === "pill" ? "pill shb3" : kind === "bar" ? "btn shb2" : `shb${cur ? " is-on" : ""}`} type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open}
        onPointerDown={() => { was.current = open; }}
        onClick={(e) => { e.stopPropagation(); if (was.current) { was.current = false; return; } setOpen(true); }}>
        {kind === "pill" ? <>{cur && <i style={{ background: cur[2] }} />}{cur ? cur[1] : "Add to shelf"}<span className="disc" aria-hidden="true" /></>
          : kind !== "bar" ? <Icon n={cur ? "check" : "plus"} /> : <>{cur ? <i style={{ background: cur[2] }} /> : <Icon n="plus" />}{cur ? cur[1] : "Add to shelf"}</>}
      </button>
      {open && (
        <div ref={box} className="shm" popover="auto" role="dialog" aria-label={`Shelf for ${g.name}`} onToggle={(e) => { if ((e as unknown as { newState: string }).newState === "closed") { setOpen(false); btn.current?.focus({ preventScroll: true }); } }}>
          {user === "guest" ? (
            <div className="shm__g">
              <b>Keep track of {g.name}</b>
              <p>Your shelf holds what you play, finish and want next. It takes a free account.</p>
              <div className="pop__a"><a className="cmd cmd--sm" href={`${SITE}/register`}>Join TechPlay</a><a className="btn" href={`${SITE}/login`}>Sign in</a></div>
            </div>
          ) : (
            <>
              {STATUS.map(([v, l, c]) => <button key={v} type="button" aria-pressed={cur?.[0] === v} onClick={() => pick(v)}><i style={{ background: c }} />{l}</button>)}
              {cur && <button className="shm__x" type="button" onClick={() => pick(null)}>Remove from shelf</button>}
            </>
          )}
        </div>
      )}
    </>
  );
}
