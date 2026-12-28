"use client";
import { useState } from "react";
import { SITE } from "@/lib/api";

type Got = { slug: string; name: string; cover?: string | null; year?: string | null };

/* The random game on its own, for the candidates of Browse (2026-12-22) */
export function Roll() {
  const [g, setG] = useState<Got | null>(null);
  const [busy, setBusy] = useState(false);
  const [miss, setMiss] = useState(false);
  const roll = async () => {
    setBusy(true); setMiss(false);
    try { const r = await (await fetch("/api/random")).json(); if (r?.slug) setG(r); else setMiss(true); } catch { setMiss(true); } finally { setBusy(false); }
  };
  return (
    <div className="rl">
      {g?.cover && !busy && <img src={g.cover} alt="" referrerPolicy="no-referrer" />}
      <p aria-live="polite">{miss ? "Nothing came back. Try again." : g && !busy ? <a href={`${SITE}/games/${g.slug}`}>{g.name}{g.year ? <small>{g.year}</small> : null}</a> : null}</p>
      <button className="pill" type="button" disabled={busy} onClick={roll}>{busy ? "Rolling" : g ? "Roll again" : "Random game"}<span className="disc" aria-hidden="true" /></button>
    </div>
  );
}
