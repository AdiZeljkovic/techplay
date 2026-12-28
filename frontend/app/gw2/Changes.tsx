"use client";
import { useMemo, useState } from "react";
import type { Change } from "@/lib/gw2";

const LABEL: Record<string, string> = { expansion: "Expansion", system: "System", economy: "Economy", business: "Business", raids_fractals: "Raids and fractals", wvw_pvp: "WvW and PvP", cosmetics: "Cosmetics" };
const month = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/* Coming back after a break: pick when you left, and the page shows what happened since */
export function Changes({ all }: { all: Change[] }) {
  const [cat, setCat] = useState("all"), [game, setGame] = useState("all"), [since, setSince] = useState("all");
  const cats = useMemo(() => [...new Set(all.map((c) => c.category))], [all]), games = useMemo(() => [...new Set(all.flatMap((c) => c.applies_to_name ? [c.applies_to_name] : []))].sort(), [all]);
  const years = useMemo(() => [...new Set(all.map((c) => c.date.slice(0, 4)))].sort().reverse(), [all]);
  const shown = all.filter((c) => (cat === "all" || c.category === cat) && (game === "all" || c.applies_to_name === game || !c.applies_to_name) && (since === "all" || c.date >= `${since}-01-01`));
  const groups = shown.reduce<[string, Change[]][]>((g, c) => { const m = month(c.date), last = g[g.length - 1]; if (last?.[0] === m) last[1].push(c); else g.push([m, [c]]); return g; }, []);
  return (
    <>
      <div className="tyr__find">
        <label><span>I last played in</span><select value={since} onChange={(e) => setSince(e.target.value)}><option value="all">Show everything</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
        <label><span>Kind of change</span><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All of them</option>{cats.map((c) => <option key={c} value={c}>{LABEL[c] ?? c}</option>)}</select></label>
        <label><span>Applies to</span><select value={game} onChange={(e) => setGame(e.target.value)}><option value="all">Everything</option>{games.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <p className="tyr__fine" role="status">{shown.length} of {all.length} changes</p>
      {groups.length === 0 ? <p className="tyr__none">Nothing matches. Try a wider choice.</p> : groups.map(([m, list]) => (
        <section key={m} className="tyr__mo"><h2>{m}</h2>
          <ol>{list.map((c) => <li key={c.date + c.title}><time dateTime={c.date}>{day(c.date)}</time><div><h3>{c.title}</h3><p>{c.summary}</p><small>{LABEL[c.category] ?? c.category}{c.applies_to_name ? `, ${c.applies_to_name}` : ""}{c.source && <>. <a href={c.source.url} target="_blank" rel="noopener noreferrer">{c.source.label}</a></>}</small></div></li>)}</ol>
        </section>
      ))}
    </>
  );
}
