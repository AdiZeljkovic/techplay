"use client";
import { useEffect, useRef, useState } from "react";
import { send, why } from "@/lib/client";

const LAUNCHERS = ["Ubisoft Connect", "Battle.net", "EA app", "Nintendo", "PC", "Itch.io"];
/* GET /search/games: the address carries the game's slug */
export type Hit = { slug: string; name: string; sub: string; image: string | null };
export const hits = (r: any): Hit[] => (r?.results ?? []).flatMap((g: any) => { const slug = String(g.url ?? "").split("/games/")[1]; return slug ? [{ slug, name: g.title, sub: g.category ?? "", image: g.image ?? null }] : []; });

export function AddGame({ statuses, have, onAdd, onClose }: { statuses: [string, string][]; have: (slug: string) => boolean; onAdd: (g: Hit, status: string, platform: string) => Promise<boolean>; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), box = useRef<HTMLInputElement>(null), [q, setQ] = useState(""), [status, setStatus] = useState("backlog"), [platform, setPlatform] = useState(""), [rows, setRows] = useState<Hit[] | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState("");
  useEffect(() => { if (dlg.current && !dlg.current.open) dlg.current.showModal(); box.current?.focus(); }, []);
  useEffect(() => {
    const s = q.trim(); setBad("");
    if (s.length < 2) { setRows(null); return; }
    const stop = new AbortController();
    const t = setTimeout(() => send(`/search/games?q=${encodeURIComponent(s)}`, { quiet: true, signal: stop.signal }).then((r) => setRows(hits(r).slice(0, 12)), (e) => { if (!stop.signal.aborted) setBad(why(e)); }), 300);
    return () => { clearTimeout(t); stop.abort(); };
  }, [q]);
  const add = async (g: Hit) => { setBusy(g.slug); await onAdd(g, status, platform.trim()); setBusy(""); };
  return (
    <dialog ref={dlg} className="gm__dlg gm__add" aria-label="Add a game" onClose={onClose}>
      <header><h2>Add a game</h2><button type="button" className="gm__x2" aria-label="Close" onClick={() => dlg.current?.close()}>×</button></header>
      <div className="gm__sel gm__addf">
        <label><span className="sv__sr">Search games</span><input ref={box} type="search" placeholder="Search games" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label><span className="sv__sr">Status for added games</span><select value={status} onChange={(e) => setStatus(e.target.value)}>{statuses.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="gm__addp"><span className="sv__sr">Platform, optional</span><input list="gm-launchers" maxLength={60} placeholder="Platform, optional: Ubisoft Connect, Battle.net, Switch" value={platform} onChange={(e) => setPlatform(e.target.value)} /><datalist id="gm-launchers">{LAUNCHERS.map((l) => <option key={l} value={l} />)}</datalist></label>
      </div>
      {bad ? <p className="sv__fine" role="alert">{bad}</p> : rows === null ? <p className="sv__fine">Type at least two letters to search.</p> : rows.length === 0 ? <p className="sv__fine">No games found.</p> : (
        <ul className="gm__addl">{rows.map((g) => { const own = have(g.slug); return <li key={g.slug}>{g.image ? <img src={g.image} alt="" referrerPolicy="no-referrer" /> : <i />}<span><b>{g.name}</b><small>{g.sub}</small></span><button type="button" className="btn sv__b" disabled={own || !!busy} aria-label={own ? `${g.name} is on your shelf` : `Add ${g.name}`} onClick={() => void add(g)}>{busy === g.slug ? "Adding" : own ? "On your shelf" : "Add"}</button></li>; })}</ul>
      )}
    </dialog>
  );
}
