"use client";
import { useEffect, useRef, useState } from "react";

const LAUNCHERS = ["Ubisoft Connect", "Battle.net", "EA app", "Nintendo", "PC", "Itch.io"];

export function AddGame({ statuses, have, onAdd, onClose }: { statuses: [string, string][]; have: Set<string>; onAdd: (g: any, status: string, platform: string) => void; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), box = useRef<HTMLInputElement>(null), [q, setQ] = useState(""), [status, setStatus] = useState("backlog"), [platform, setPlatform] = useState(""), [rows, setRows] = useState<any[] | null>(null), [done, setDone] = useState<string[]>([]);
  useEffect(() => { if (dlg.current && !dlg.current.open) dlg.current.showModal(); box.current?.focus(); }, []);
  useEffect(() => {
    if (q.trim().length < 2) { setRows(null); return; }
    const t = setTimeout(async () => { try { const r = await (await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`)).json(); setRows((r.results ?? []).filter((x: any) => x.kind === "Game").slice(0, 12)); } catch { setRows([]); } }, 300);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <dialog ref={dlg} className="gm__dlg gm__add" aria-label="Add a game" onClose={onClose}>
      <header><h2>Add a game</h2><button type="button" className="gm__x2" aria-label="Close" onClick={() => dlg.current?.close()}>×</button></header>
      <div className="gm__sel gm__addf">
        <label><span className="sv__sr">Search games</span><input ref={box} type="search" placeholder="Search games" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label><span className="sv__sr">Status for added games</span><select value={status} onChange={(e) => setStatus(e.target.value)}>{statuses.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="gm__addp"><span className="sv__sr">Platform, optional</span><input list="gm-launchers" placeholder="Platform, optional: Ubisoft Connect, Battle.net, Switch" value={platform} onChange={(e) => setPlatform(e.target.value)} /><datalist id="gm-launchers">{LAUNCHERS.map((l) => <option key={l} value={l} />)}</datalist></label>
      </div>
      {rows === null ? <p className="sv__fine">Type at least two letters to search.</p> : rows.length === 0 ? <p className="sv__fine">No games found.</p> : (
        <ul className="gm__addl">{rows.map((g) => { const slug = g.url.split("/games/")[1], own = have.has(slug) || done.includes(slug); return <li key={slug}>{g.image ? <img src={g.image} alt="" referrerPolicy="no-referrer" /> : <i />}<span><b>{g.title}</b><small>{g.sub}</small></span><button type="button" className="btn sv__b" disabled={own} aria-label={`Add ${g.title}`} onClick={() => { onAdd({ slug, name: g.title, cover_url: g.image ?? null }, status, platform.trim()); setDone([...done, slug]); }}>{own ? "On your shelf" : "Add"}</button></li>; })}</ul>
      )}
    </dialog>
  );
}
