"use client";
import { useEffect, useRef, useState } from "react";
import { Members, useSession } from "@/components/Session";
import { say, send, why } from "@/lib/client";
import { begin, begun, isNew, mark, startSteam } from "@/lib/newcomer";
import { hits, type Hit } from "../profile/[username]/AddGame";
import { useLinks } from "../settings/Connections";

export const Welcome = () => <main id="main" className="stg"><Members title="Sign in to set up your library" text="It takes a free account."><Start /></Members></main>;

function Start() {
  const { account, me } = useSession(), [ok, setOk] = useState(false), [flag, setFlag] = useState("");
  /* For somebody new, or with nothing on the shelf yet. Anyone else has their library already. */
  useEffect(() => {
    if (ok || !account) return;
    if (isNew(account) || begun(account)) { if (!begun(account)) mark("wizard_shown"); begin(account); setFlag(new URLSearchParams(location.search).get("steam") ?? ""); history.replaceState(history.state, "", "/welcome"); setOk(true); }
    else if (me) { if (me.games === 0) setOk(true); else location.replace(`/profile/${encodeURIComponent(me.username)}?tab=library`); }
  }, [ok, account, me]);
  if (!ok || !account) return <div className="wrap st__in"><p className="st__none" role="status">Loading.</p></div>;
  return (
    <div className="wrap st__in wl__in">
      <header className="wl__h"><h1>Welcome, {account.display_name || account.username}</h1><p>Start with the games you have. Bring them from Steam, from a file, or pick a few by hand. You can skip any of it and come back later.</p></header>
      <div className="wl__c"><Steam flag={flag} /><Csv /><Pick /></div>
      <End />
    </div>
  );
}

function Steam({ flag }: { flag: string }) {
  const l = useLinks(), row = l.of("steam"), [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); mark("wizard_steam_click"); try { await startSteam("/welcome"); } catch (e) { say(why(e), "bad"); setBusy(false); } };
  const wait = row && ["pending", "syncing"].includes(row.sync_status) && !row.sync_stale;
  return (
    <section className="st__card"><header><h2>Import from Steam</h2><p>Your library, hours and achievements. You sign in on Steam&rsquo;s own page, and your game details there have to be public.</p></header>
      {flag === "error" && !row && <p className="st__msg is-bad" role="alert">Steam could not confirm that sign-in. Please try again.</p>}
      {row ? <p className="st__msg is-ok" role="status">{row.display_name ? `Connected as ${row.display_name}. ` : "Steam is connected. "}{wait ? "Your games are arriving now, and you can carry on in the meantime." : row.sync_error ?? "Your games are on your shelf."}</p>
        : <div className="st__save"><button type="button" className="pill" disabled={busy || l.loading} onClick={() => void go()}>{busy ? "Opening Steam" : "Connect Steam"}<span className="disc" aria-hidden="true" /></button></div>}
      <p className="st__hint">Xbox, PlayStation, Epic Games and GOG are under <a href="/settings?section=connections">Connections in your settings</a>.</p>
    </section>
  );
}

type Done = { imported: number; skipped_count: number; skipped: string[] };
/* POST /collection/import: a name on each line, then a status and hours if there are any; 500 lines, 1 MB */
function Csv() {
  const { renew } = useSession(), box = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [bad, setBad] = useState(""), [done, setDone] = useState<Done | null>(null);
  const take = async (f?: File) => {
    if (box.current) box.current.value = "";
    if (!f) return;
    setBad(""); setDone(null);
    if (f.size > 1024 * 1024) { setBad("That file is over 1 MB. Split it and send the parts."); return; }
    setBusy(true);
    try { const b = new FormData(); b.append("file", f); const d = (await send("/collection/import", { method: "POST", body: b })).data as Done; setDone(d); if (d.imported) mark("wizard_pick_done"); void renew(); } catch (e) { setBad(why(e)); }
    setBusy(false);
  };
  return (
    <section className="st__card"><header><h2>Import a CSV file</h2><p>One game on a line: name, status, hours. Only the name is needed, up to 500 games at a time. Exports from other trackers work when the name comes first.</p></header>
      <div className="st__save"><button type="button" className="btn" disabled={busy} onClick={() => box.current?.click()}>{busy ? "Importing" : done ? "Choose another file" : "Choose a file"}</button><input ref={box} type="file" accept=".csv,.txt,text/csv,text/plain" hidden onChange={(e) => void take(e.target.files?.[0])} /></div>
      {bad && <p className="st__fe" role="alert">{bad}</p>}
      {done && <div className={`st__msg${done.imported ? " is-ok" : " is-bad"}`} role="status">{done.imported} {done.imported === 1 ? "game is" : "games are"} on your shelf.{done.skipped_count > 0 && ` Not found (${done.skipped_count}): ${done.skipped.join(", ")}${done.skipped_count > done.skipped.length ? " and more" : ""}.`}</div>}
      <p className="st__hint">Example: Elden Ring, completed, 120. Statuses are playing, played, backlog, completed, wishlist, paused and dropped.</p>
    </section>
  );
}

function Pick() {
  const { lib, shelve } = useSession(), [q, setQ] = useState(""), [rows, setRows] = useState<Hit[] | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState("");
  useEffect(() => {
    const s = q.trim(); setBad("");
    if (s.length < 2) { setRows(null); return; }
    const stop = new AbortController(), t = setTimeout(() => send(`/search/games?q=${encodeURIComponent(s)}`, { quiet: true, signal: stop.signal }).then((r) => setRows(hits(r).slice(0, 6)), (e) => { if (!stop.signal.aborted) setBad(why(e)); }), 300);
    return () => { clearTimeout(t); stop.abort(); };
  }, [q]);
  const add = async (g: Hit) => { setBusy(g.slug); if (!Object.keys(lib).length) mark("wizard_pick_done"); await shelve(g.slug, { status: "backlog" }, g.name); setBusy(""); };
  return (
    <section className="st__card"><header><h2>Pick a few by hand</h2><p>Search for games you own or love. They go in your backlog, and you can move them later.</p></header>
      <div className="st__f"><label htmlFor="wl-q">Search games</label><input id="wl-q" type="search" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} /></div>
      {bad ? <p className="st__fe" role="alert">{bad}</p> : rows?.length === 0 ? <p className="st__hint" role="status">No games found.</p> : rows && <ul className="wl__find">{rows.map((g) => <li key={g.slug}>{g.image ? <img src={g.image} alt="" referrerPolicy="no-referrer" /> : <i />}<span><b>{g.name}</b><small>{g.sub}</small></span><button type="button" className="btn" disabled={g.slug in lib || !!busy} aria-label={g.slug in lib ? `${g.name} is on your shelf` : `Add ${g.name}`} onClick={() => void add(g)}>{busy === g.slug ? "Adding" : g.slug in lib ? "Added" : "Add"}</button></li>)}</ul>}
    </section>
  );
}

function End() {
  const { me, account } = useSession(), n = me?.games ?? 0, who = account?.username ?? "me";
  return <div className="wl__end" style={{ marginTop: 32 }}>{n > 0 ? <><a className="pill" href={`/profile/${encodeURIComponent(who)}?tab=library`}>See your collection<span className="disc" aria-hidden="true" /></a><a className="btn" href="/">Go to the front page</a><p className="wl__skip">{n.toLocaleString("en-GB")} {n === 1 ? "game" : "games"} on your shelf.</p></> : <><a className="btn" href="/" onClick={() => mark("wizard_skipped")}>Skip for now</a><p className="wl__skip">The front page keeps a short list of what is left.</p></>}</div>;
}
