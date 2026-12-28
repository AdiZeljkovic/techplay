"use client";
import { useMemo, useState } from "react";
import type { Person } from "@/lib/gta6";

/* Two leads carry the story, so they carry the page. Everyone else stands behind them. */
export function Cast({ cast, site }: { cast: Person[]; site: string }) {
  const [q, setQ] = useState("");
  const leads = cast.filter((c) => c.role === "protagonist");
  const rest = useMemo(() => { const t = q.trim().toLowerCase(); return cast.filter((c) => c.role !== "protagonist" && (!t || c.name.toLowerCase().includes(t))); }, [cast, q]);
  return (
    <>
      <section className="vcc">
        <h1 className="vc__vh">GTA 6 Characters</h1>
        {leads.map((c) => <a key={c.slug} href={`${site}/gta6/characters/${c.slug}`}><img src={c.image} alt="" /><span><small>Protagonist</small><b>{c.name}</b><u>Read the profile</u></span></a>)}
      </section>
      <section className="vcc2 wrap">
        <header><h2>The cast</h2><label><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the cast" aria-label="Search the cast" /></label></header>
        <p>Every confirmed character, updated as Rockstar reveals more.</p>
        <ul>{rest.map((c) => <li key={c.slug}><a href={`${site}/gta6/characters/${c.slug}`}><img src={c.image} alt="" loading="lazy" /><b>{c.name}</b></a></li>)}</ul>
        {!rest.length && <p>Nobody by that name.</p>}
      </section>
    </>
  );
}
