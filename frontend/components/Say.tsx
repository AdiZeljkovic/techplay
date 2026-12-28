"use client";
import "./say.css";
import { useEffect, useRef, useState } from "react";

/* What an action did, in one line in the corner: saved, refused, or what it earned. Written by say() and by what a write paid. */
type Line = { id: number; text: string; kind: "ok" | "bad" | "xp" };

export function Say() {
  const [lines, setLines] = useState<Line[]>([]), n = useRef(0), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const put = (text: string, kind: Line["kind"]) => { const id = ++n.current; setLines((l) => [...l.filter((x) => x.text !== text).slice(-2), { id, text, kind }]); setTimeout(() => setLines((l) => l.filter((x) => x.id !== id)), kind === "bad" ? 7000 : 4200); };
    const a = (e: Event) => { const d = (e as CustomEvent).detail; put(d.text, d.kind); };
    const b = (e: Event) => {
      const d = (e as CustomEvent).detail ?? {};
      for (const x of d.unlocked ?? []) put(`Achievement unlocked: ${x.name}`, "xp");
      if (Number(d.xp) > 0) put(`+${d.xp} XP`, "xp");
    };
    addEventListener("tp:say", a); addEventListener("tp:rewards", b);
    return () => { removeEventListener("tp:say", a); removeEventListener("tp:rewards", b); };
  }, []);
  /* A popover sits in the browser's top layer, and opening it again puts it above a dialog that was opened since */
  useEffect(() => { const el = box.current; if (!el?.showPopover) return; if (el.matches(":popover-open")) el.hidePopover(); if (lines.length) el.showPopover(); }, [lines]);
  return <div ref={box} popover="manual" className="say" role="status" aria-live="polite">{lines.map((l) => <p key={l.id} className={`is-${l.kind}`}>{l.text}</p>)}</div>;
}