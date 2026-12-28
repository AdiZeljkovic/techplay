"use client";
import { createContext, useContext, useEffect, useRef, useState, type MouseEvent } from "react";
import { Icon } from "@/components/ui";
import { type Seed } from "./Shelf";

export const SITE = "https://techplay.gg";
export type Opt = { value: string; label: string; count?: number };
export const PeekCtx = createContext<(g: Seed, list?: Seed[]) => void>(() => {});

/* A plain click opens the quick look; ctrl, cmd and the middle button still open the game's page */
export function usePeek(g: Seed, list?: Seed[]) {
  const open = useContext(PeekCtx);
  return (e: MouseEvent) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); open(g, list); };
}

export function Dd({ name, value, all, opts, onPick, word }: { name: string; value: string; all?: string; opts: Opt[]; onPick: (v: string) => void; word?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const c = (e: globalThis.MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("click", c); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("click", c); document.removeEventListener("keydown", k); };
  }, [open]);
  const cur = opts.find((o) => o.value === value);
  return (
    <div className={`dd${word ? " dd--w" : ""}`} ref={box}>
      <button type="button" aria-expanded={open} aria-label={word ? `${name}: ${cur?.label ?? all ?? ""}` : undefined} className={cur && all ? "is-on" : undefined} onClick={() => setOpen(!open)}><span>{cur?.label ?? (word && all ? all : name)}</span><Icon n="chev" /></button>
      {open && <div className="dd__p" role="group" aria-label={name}>
        {all && <button type="button" aria-pressed={!value} onClick={() => { onPick(""); setOpen(false); }}>{all}</button>}
        {opts.map((o) => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => { onPick(o.value); setOpen(false); }}><span>{o.label}</span>{o.count != null && <small>{o.count.toLocaleString("en-GB")}</small>}</button>)}
      </div>}
    </div>
  );
}
