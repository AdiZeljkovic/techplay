"use client";
import { useEffect, useMemo, useState } from "react";
import { SITE } from "@/lib/api";
import { refresh, say, send, useApi, why } from "@/lib/client";
import { Blank, nf, useKeys, useRun } from "./Frame";

/* The day turns at midnight where the server keeps its clock (config/app.php), not where the reader sits */
const left = () => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Sarajevo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()), n = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0), m = 1440 - n("hour") * 60 - n("minute"); return `${Math.floor(m / 60)}h ${m % 60}m`; };

/* GET /user/quests, one row */
type Row = { id: number; name: string; description: string; type: string; criteria_type?: string; criteria_value: number; xp_reward: number; progress: number; completed: boolean; is_seasonal: boolean };
type Quest = { id: number; name: string; text: string; does: string; xp: number; now: number; of: number; done: boolean };
const BOARDS = [
  { key: "daily", title: "Today", note: "Fresh every day.", resets: "Midnight", when: "at midnight" },
  { key: "weekly", title: "This week", note: "A new board every Monday.", resets: "Monday", when: "on Monday" },
  { key: "permanent", title: "First steps", note: "One lap of the site, done once.", resets: "Never", when: "never" },
];
/* Where each kind of quest is done, by what moves it. A kind that is not here has no place on the site any more (the diary, the
   forum), so its quests stay off the board instead of asking for something nobody can do. */
const WHERE: Record<string, { href?: string; go: string }> = {
  daily_login: { go: "Claim the streak" },
  streak_days: { go: "Claim the streak daily" },
  game_added: { href: "?tab=library", go: "Open the collection" },
  game_completed: { href: "?tab=library", go: "Open the collection" },
  game_rated: { href: "?tab=library", go: "Open the collection" },
  comment_posted: { href: `${SITE}/news`, go: "Read the news" },
  giveaway_entered: { href: `${SITE}/giveaways`, go: "See the giveaways" },
  platform_connected: { href: `${SITE}/settings?section=connections`, go: "Connect a platform" },
  friend_made: { href: "#friends", go: "Open your friends" },
  list_published: { href: `${SITE}/lists`, go: "Open the lists" },
};
const SLOTS = 11;

/* A quest log: the streak and the totals in the rail, one board at a time in the middle, the quest itself on the right. */
export function Progress() {
  const day = useApi<any>("/user/streak"), log = useApi<any>("/user/quests"), s = day.data?.data;
  const [busy, setBusy] = useState(false), [clock, setClock] = useState(""), [board, setBoard] = useState(BOARDS[0].key), [qi, setQi] = useState(0), [sheet, setSheet] = useState(false), { play } = useRun();
  useEffect(() => { setClock(left()); const t = setInterval(() => setClock(left()), 30000); return () => clearInterval(t); }, []);
  const boards = useMemo(() => {
    const rows = ((log.data?.data ?? []) as Row[]).filter((q) => !q.is_seasonal && (!q.criteria_type || q.criteria_type in WHERE));
    return BOARDS.map((b) => ({ ...b, quests: rows.filter((q) => q.type === b.key).map((q): Quest => ({ id: q.id, name: q.name, text: q.description, does: q.criteria_type ?? "", xp: q.xp_reward, now: Math.min(q.progress, q.criteria_value), of: Math.max(1, q.criteria_value), done: q.completed })).sort((x, y) => Number(x.done) - Number(y.done) || y.now / y.of - x.now / x.of) }));
  }, [log.data]);
  const claimed = !!s?.claimed_today, streak = Number(s?.streak ?? 0), can = !!s && !claimed && !busy;
  const claim = async () => {
    if (!can) return;
    setBusy(true);
    try {
      /* what it paid arrives with the answer and is announced in the corner (lib/client) */
      const r = await send("/user/streak/claim", { method: "POST" }), n = Number(r?.data?.streak ?? streak + 1);
      day.put({ success: true, data: { ...s, ...r?.data, streak: n, claimed_today: true, at_risk: false } }); play(880, .07);
      say(n > 1 ? `Streak claimed. ${n} days in a row.` : "Streak claimed. Day one.");
      void refresh("/user/quests"); void refresh("/users/");
    } catch (e) { say(why(e), "bad"); } finally { setBusy(false); }
  };
  const b = boards.find((x) => x.key === board)!, list = b.quests, q = list[Math.min(qi, list.length - 1)], w = q ? WHERE[q.does] : undefined;
  const pick = (k: string) => { setBoard(k); setQi(0); setSheet(false); play(480); };
  const step = (k: number) => { const n = BOARDS.findIndex((x) => x.key === board); pick(BOARDS[(n + k + BOARDS.length) % BOARDS.length].key); };
  const move = (k: number) => { const v = Math.max(0, Math.min(list.length - 1, qi + k)); if (v !== qi) { setQi(v); play(520); } };
  const stop = (f: () => void) => (e: KeyboardEvent) => { e.preventDefault(); f(); };
  useKeys({ z: () => step(-1), c: () => step(1), ArrowUp: stop(() => move(-1)), ArrowDown: stop(() => move(1)), x: () => void claim() });
  const all = boards.flatMap((x) => x.quests), cleared = all.filter((x) => x.done).length, open = all.filter((x) => !x.done), xpLeft = open.reduce((n, x) => n + x.xp, 0);
  const today = boards[0].quests, pct = (x: Quest) => (x.done ? 100 : Math.round(x.now / x.of * 100));
  /* Eleven lamps. A longer streak keeps ten of them lit and the last one waiting. */
  const lit = claimed ? Math.min(streak, SLOTS) : Math.min(streak, SLOTS - 1);
  const pill = (text: string) => <button type="button" className="pill" disabled={!can} onClick={() => void claim()}>{claimed ? "Claimed" : busy ? "Claiming" : text}<span className="disc" aria-hidden="true" /></button>;

  return (
    <div className="wrap sv__body pcl pqs">
      <div className="pdk">
      <header className="pcl__head">
        <h1>Quests</h1>
        {clock && <p className="pqs__clock"><i aria-hidden="true" />Today&rsquo;s board resets in {clock}</p>}
      </header>

      <ul className="pcl__tiles pqs__tiles">
        <li className="pqs__str">
          <small>Streak</small>
          <b>{s ? streak : "–"} <span>{streak === 1 ? "day" : "days"}</span></b>
          <ol aria-hidden="true">{Array.from({ length: SLOTS }, (_, i) => <li key={i} className={i < lit ? "is-on" : i === lit && s && !claimed ? "is-next" : ""} />)}</ol>
          <span className="pqs__claim">
            <em>{!s ? (day.error ? "The streak did not load." : "Loading.") : claimed ? "Claimed. Back tomorrow." : s.at_risk ? "Ends tonight. Claim to keep it going." : "Claim today to start one."}</em>
            {day.error && !s ? <button type="button" className="pill" onClick={() => void day.reload()}>Try again<span className="disc" aria-hidden="true" /></button> : pill("Claim")}
          </span>
        </li>
        <li>
          <small>Cleared</small>
          <b>{cleared}<span>/{all.length}</span></b>
          <span className="pcl__tb"><u style={{ width: `${Math.max(cleared / (all.length || 1) * 100, 1)}%` }} /></span>
          <em>Today {today.filter((x) => x.done).length} of {today.length}</em>
        </li>
        <li>
          <small>Still to earn</small>
          <b>+{nf(xpLeft)} <span>XP</span></b>
          <em>On {open.length} open {open.length === 1 ? "quest" : "quests"}</em>
        </li>
      </ul>

      <div className="pcl__bar">
        <ul className="pcl__chips">{boards.map((x) => <li key={x.key}><button type="button" aria-pressed={board === x.key} onClick={() => pick(x.key)}>{x.title}<small>{x.quests.filter((y) => y.done).length}/{x.quests.length}</small></button></li>)}</ul>
      </div>
      </div>

      {!log.data ? <Blank wait={log.loading} reload={log.reload} /> : (
      <div className="pcl__main">
        <div className="pqs__col" key={board}>
          {list.length > 0 ? <>
          <p className="pqs__note">{b.note} {list.filter((x) => x.done).length} of {list.length} cleared, resets {b.when}.</p>
          <ul className="pqs__l">{list.map((x, n) => (
            <li key={x.id} className={`${n === qi ? "is-cur" : ""}${x.done ? " is-done" : ""}`}>
              <button type="button" onClick={() => { setQi(n); setSheet(true); play(520); }}>
                <span className="pqs__ring" style={{ ["--p" as string]: `${pct(x)}%` }} aria-hidden="true">{x.done ? <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg> : <b>{pct(x)}%</b>}</span>
                <span className="pqs__n"><b>{x.name}</b><small>{x.text}</small></span>
                <span className="pqs__p">{x.done ? "Cleared" : `${x.now} of ${x.of}`}</span>
                <span className="pqs__r"><b>+{x.xp} XP</b></span>
              </button>
            </li>
          ))}</ul>
          </> : <p className="sv__none">{b.key === "permanent" ? "Every first step is behind you." : "No quests on this board right now."}</p>}
        </div>

        <aside className="pcl__side">
          {q && (
            <div className={`gm__item pcl__item pqs__item${sheet ? " is-open" : ""}`} aria-live="polite" style={{ ["--c" as string]: q.done ? "#6FE3A0" : "var(--red)" }}>
              <button type="button" className="gm__x" aria-label="Close" onClick={() => setSheet(false)}>×</button>
              <div className="pqs__ih">
                <span className="pqs__ring is-big" style={{ ["--p" as string]: `${pct(q)}%` }} aria-hidden="true">{q.done ? <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg> : <b>{q.now}/{q.of}</b>}</span>
                <div><p className="pcl__tag"><i aria-hidden="true" />{b.title}, {q.done ? "cleared" : `${q.now} of ${q.of}`}</p><h2>{q.name}</h2></div>
              </div>
              <p className="pqs__d">{q.text}</p>
              <dl className="pcl__facts pqs__facts"><div><dt>XP</dt><dd>+{q.xp}</dd></div><div><dt>Resets</dt><dd>{b.resets}</dd></div></dl>
              {!q.done && (q.does === "daily_login" ? pill("Claim the streak") : w?.href ? <a className="pill" href={w.href}>{w.go}<span className="disc" aria-hidden="true" /></a> : w ? <p className="pqs__d">{w.go}, from the Streak tile above.</p> : null)}
            </div>
          )}
        </aside>
      </div>
      )}
    </div>
  );
}
