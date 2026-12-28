"use client";
import { useEffect, useMemo, useState } from "react";
import { SITE } from "@/lib/api";
import { nf, useKeys, useRun } from "./Frame";
import { BOARDS, SAMPLE, type Quest } from "./owner";

const left = () => { const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0); const t = Math.round((m.getTime() - n.getTime()) / 60000); return `${Math.floor(t / 60)}h ${t % 60}m left`; };

/* Where each quest is done */
type Where = { href?: string; go: string };
const finish: Where = { href: "?tab=library", go: "Open the collection" };
const WHERE: Record<string, Where> = {
  "Check In": { go: "Claim the streak" },
  "Add a Game": { href: "?tab=library", go: "Open the collection" },
  "Back From the Backlog": { href: "?tab=library&status=backlog", go: "Open the backlog" },
  "First Game": { href: "?tab=library", go: "Open the collection" },
  "Chime In": { href: `${SITE}/news`, go: "Read the news" },
  "Five Days Running": { go: "Claim the streak daily" },
  "Rate a Game": { href: "?tab=library", go: "Open the collection" },
  "First Completion": finish,
  "Try Your Luck": { go: "Enter a giveaway while one is running" },
};

/* A quest log: the streak and the totals in the rail, one board at a time in the middle, the quest itself on the right.
   Which quests are done and the streak are a sample, the quests and their XP are the live ones. */
export function Progress() {
  const [claimed, setClaimed] = useState(false), [clock, setClock] = useState(""), [board, setBoard] = useState(BOARDS[0].key), [qi, setQi] = useState(0), [sheet, setSheet] = useState(false), { pay, play } = useRun();
  useEffect(() => { setClock(left()); const t = setInterval(() => setClock(left()), 30000); return () => clearInterval(t); }, []);
  const day = SAMPLE.streak + 1, streak = claimed ? day : SAMPLE.streak;
  const done = (q: Quest) => !!q.done || (claimed && q.name === "Check In");
  const claim = () => { if (claimed) return; setClaimed(true); pay(20, "Streak claimed. Check In cleared. +20 XP"); };
  const b = BOARDS.find((x) => x.key === board)!, list = useMemo(() => [...b.quests].sort((x, y) => Number(done(x)) - Number(done(y)) || y.now / y.of - x.now / x.of), [b, claimed]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = list[Math.min(qi, list.length - 1)], w = q ? WHERE[q.name] : undefined;
  const pick = (k: string) => { setBoard(k); setQi(0); setSheet(false); play(480); };
  const step = (k: number) => { const n = BOARDS.findIndex((x) => x.key === board); pick(BOARDS[(n + k + BOARDS.length) % BOARDS.length].key); };
  const move = (k: number) => { const v = Math.max(0, Math.min(list.length - 1, qi + k)); if (v !== qi) { setQi(v); play(520); } };
  const stop = (f: () => void) => (e: KeyboardEvent) => { e.preventDefault(); f(); };
  useKeys({ z: () => step(-1), c: () => step(1), ArrowUp: stop(() => move(-1)), ArrowDown: stop(() => move(1)), x: () => claim() });
  const all = BOARDS.flatMap((x) => x.quests), cleared = all.filter(done).length, open = all.filter((x) => !done(x));
  const xpLeft = open.reduce((s, x) => s + x.xp, 0);
  const tb = BOARDS[0], tbDone = tb.quests.filter(done).length;
  const resets = b.key === "today" ? "Midnight" : b.key === "week" ? "Monday" : "Never";
  const pct = (x: Quest) => (done(x) ? 100 : Math.round(x.now / x.of * 100));

  return (
    <div className="wrap sv__body pcl pqs">
      <div className="pdk">
      <header className="pcl__head">
        <h1>Quests</h1>
        {clock && <p className="pqs__clock"><i aria-hidden="true" />Today&rsquo;s board resets in {clock.replace(" left", "")}</p>}
      </header>

      <ul className="pcl__tiles pqs__tiles">
        <li className="pqs__str">
          <small>Streak</small>
          <b>{streak} <span>{streak === 1 ? "day" : "days"}</span></b>
          <ol aria-hidden="true">{Array.from({ length: 11 }, (_, i) => <li key={i} className={i < streak ? "is-on" : i === streak && !claimed ? "is-next" : ""} />)}</ol>
          <span className="pqs__claim">
            <em>{claimed ? "Claimed. Back tomorrow." : "Ends tonight. Claim to keep it going."}</em>
            <button type="button" className="pill" disabled={claimed} onClick={claim}>{claimed ? "Claimed" : "Claim"}<span className="disc" aria-hidden="true" /></button>
          </span>
        </li>
        <li>
          <small>Cleared</small>
          <b>{cleared}<span>/{all.length}</span></b>
          <span className="pcl__tb"><u style={{ width: `${Math.max(cleared / all.length * 100, 1)}%` }} /></span>
          <em>Today {tbDone} of {tb.quests.length}</em>
        </li>
        <li>
          <small>Still to earn</small>
          <b>+{nf(xpLeft)} <span>XP</span></b>
          <em>On {open.length} open {open.length === 1 ? "quest" : "quests"}</em>
        </li>
      </ul>

      <div className="pcl__bar">
        <ul className="pcl__chips">{BOARDS.map((x) => { const n = x.quests.filter(done).length; return <li key={x.key}><button type="button" aria-pressed={board === x.key} onClick={() => pick(x.key)}>{x.title}<small>{n}/{x.quests.length}</small></button></li>; })}</ul>
      </div>
      </div>

      <div className="pcl__main">
        <div className="pqs__col" key={board}>
          <p className="pqs__note">{b.key === "today" ? "Fresh every day." : b.note + "."} {b.quests.filter(done).length} of {b.quests.length} cleared, resets {resets === "Never" ? "never, done once" : resets === "Midnight" ? "at midnight" : "on Monday"}.</p>
          <ul className="pqs__l">{list.map((x, n) => (
            <li key={x.name} className={`${n === qi ? "is-cur" : ""}${done(x) ? " is-done" : ""}`}>
              <button type="button" onClick={() => { setQi(n); setSheet(true); play(520); }}>
                <span className="pqs__ring" style={{ ["--p" as string]: `${pct(x)}%` }} aria-hidden="true">{done(x) ? <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg> : <b>{pct(x)}%</b>}</span>
                <span className="pqs__n"><b>{x.name}</b><small>{x.text}</small></span>
                <span className="pqs__p">{done(x) ? "Cleared" : `${x.now} of ${x.of}`}</span>
                <span className="pqs__r"><b>+{x.xp} XP</b></span>
              </button>
            </li>
          ))}</ul>
        </div>

        <aside className="pcl__side">
          {q && (
            <div className={`gm__item pcl__item pqs__item${sheet ? " is-open" : ""}`} aria-live="polite" style={{ ["--c" as string]: done(q) ? "#6FE3A0" : "var(--red)" }}>
              <button type="button" className="gm__x" aria-label="Close" onClick={() => setSheet(false)}>×</button>
              <div className="pqs__ih">
                <span className="pqs__ring is-big" style={{ ["--p" as string]: `${pct(q)}%` }} aria-hidden="true">{done(q) ? <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg> : <b>{q.now}/{q.of}</b>}</span>
                <div><p className="pcl__tag"><i aria-hidden="true" />{b.title}, {done(q) ? "cleared" : `${q.now} of ${q.of}`}</p><h2>{q.name}</h2></div>
              </div>
              <p className="pqs__d">{q.text}</p>
              <dl className="pcl__facts pqs__facts"><div><dt>XP</dt><dd>+{q.xp}</dd></div><div><dt>Resets</dt><dd>{resets}</dd></div></dl>
              {!done(q) && (q.name === "Check In" ? <button type="button" className="pill" disabled={claimed} onClick={claim}>Claim the streak<span className="disc" aria-hidden="true" /></button> : w?.href ? <a className="pill" href={w.href}>{w.go}<span className="disc" aria-hidden="true" /></a> : w ? <p className="pqs__d">{w.go}, from the Streak tile above.</p> : null)}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
