"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ApiError, refresh, send, why } from "@/lib/client";
import { useAccount, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Page } from "./Frame";
import { day as full } from "./hero";
import type { Gw2Change } from "./types";

const LABEL: Record<string, string> = { expansion: "Expansion", system: "System", economy: "Economy", business: "Business", raids_fractals: "Raids and fractals", wvw_pvp: "WvW and PvP", cosmetics: "Cosmetics" };
const month = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/* Coming back after a break. Anyone can pick a year; with an account connected the day is kept with it and the list is only what applies to what you own. */
export function Changes({ all }: { all: Gw2Change[] }) {
  const { state } = useAccount(), mine = useGw2<{ returned_from: string | null; changes: Gw2Change[] }>("/gw2/whats-new", { keep: true }).data, list = mine?.changes ?? all;
  const [cat, setCat] = useState("all"), [game, setGame] = useState("all"), [since, setSince] = useState("all");
  const [date, setDate] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), kept = mine?.returned_from ?? "";
  useEffect(() => setDate(kept), [kept]);
  const cats = useMemo(() => [...new Set(list.map((c) => c.category))], [list]), games = useMemo(() => [...new Set(list.flatMap((c) => c.applies_to_name ? [c.applies_to_name] : []))].sort(), [list]);
  const years = useMemo(() => [...new Set(all.map((c) => c.date.slice(0, 4)))].sort().reverse(), [all]);
  const shown = list.filter((c) => (cat === "all" || c.category === cat) && (game === "all" || c.applies_to_name === game || !c.applies_to_name) && (mine || since === "all" || c.date >= `${since}-01-01`));
  const groups = shown.reduce<[string, Gw2Change[]][]>((g, c) => { const m = month(c.date), last = g[g.length - 1]; if (last?.[0] === m) last[1].push(c); else g.push([m, [c]]); return g; }, []);
  const save = async (to: string | null) => {
    if (busy) return; setBusy(true); setError(null);
    try { await send("/gw2/returned", { method: "PUT", body: { date: to } }); await refresh("/gw2/whats-new"); } catch (e) { setError(e instanceof ApiError ? e.of("date") ?? e.message : why(e)); } finally { setBusy(false); }
  };
  return (
    <Page art="whats-new" on="What changed" title="What changed while you were away" line="Every dated change worth knowing, with a source you can check." ad={all.length > 0}
      set={<form className="gw__set" onSubmit={(e: FormEvent) => { e.preventDefault(); void save(date || null); }}>
        {mine ? <label><span>I last played on</span><input type="date" value={date} min="2012-08-28" max={new Date().toISOString().slice(0, 10)} disabled={busy} aria-invalid={!!error} onChange={(e) => setDate(e.target.value)} /></label>
          : <label><span>I last played in</span><select value={since} onChange={(e) => setSince(e.target.value)}><option value="all">Show everything</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>}
        {mine && date !== kept && <button type="submit" className="tyr__sk" disabled={busy}>{date ? "Show what changed since" : "Show everything"}</button>}
        {kept && date === kept && <button type="button" className="tyr__sk" disabled={busy} onClick={() => void save(null)}>Show everything</button>}
        {error && <p className="tyr__err" role="alert">{error}</p>}
        <label><span>Kind of change</span><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All of them</option>{cats.map((c) => <option key={c} value={c}>{LABEL[c] ?? c.replace(/_/g, " ")}</option>)}</select></label>
        <label><span>Applies to</span><select value={game} onChange={(e) => setGame(e.target.value)}><option value="all">Everything</option>{games.map((c) => <option key={c}>{c}</option>)}</select></label>
      </form>}>
      <div className="gw__say">
        <p className="tyr__fine" role="status">{shown.length} of {list.length} changes{mine ? `${kept ? ` since ${full(kept)}` : ""}, only for what your account owns. The game does not report whether you own Visions of Eternity, so its changes stay in and are marked` : ""}.</p>
        {(state === "guest" || state === "none") && <p className="tyr__fine"><a href="/gw2">Connect your account</a> to see only what applies to what you own, since the day you left.</p>}
      </div>
      <div className="gw__g">
        {groups.length === 0 ? <section className="pl"><p>{list.length ? "Nothing matches. Try a wider choice." : "Nothing we have recorded changed since then."}</p></section> : groups.map(([m, rows]) => (
          <section key={m} className="pl"><h2>{m}</h2>
            <ol className="chg">{rows.map((c) => <li key={c.date + c.title}><time dateTime={c.date}>{day(c.date)}</time><div><h3>{c.title}</h3><p>{c.summary}</p><small>{LABEL[c.category] ?? c.category.replace(/_/g, " ")}{c.applies_to_name ? `, ${c.applies_to_name}` : ""}{mine && c.yours === null ? ", we cannot tell whether you own it" : ""}{c.source && <>. <a href={c.source.url} target="_blank" rel="noopener noreferrer">{c.source.label ?? "Source"}</a></>}</small></div></li>)}</ol>
          </section>
        ))}
      </div>
      {all.length > 0 && <RailAd />}
    </Page>
  );
}
