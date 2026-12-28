"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Key, usePad, useTick } from "@/components/GameUi";
import { useAccount } from "./Account";
import { advise, CONFIDENCE, GOALS, REWARD, type Step } from "./advisor";
import { Banner, SampleNote } from "./Frame";

const ART: Record<string, string> = { vault: "vault", masteries: "masteries", achievements: "achievements", gear: "ascended", fractals: "fractals", mounts: "mounts" };
const BAND: Record<string, string> = { quick: "A few minutes", session: "An evening", long: "A project, weeks not hours" };
const nf = (n: number) => n.toLocaleString("en-GB");

export function Next() {
  const { snap } = useAccount();
  const [goal, setGoal] = useState<string | null>(null), [at, setAt] = useState(0), [told, setTold] = useState<Record<string, string>>({});
  const { on, flip, play } = useTick();
  useEffect(() => { try { setGoal(localStorage.getItem("techplay.gw2.goal")); setTold(JSON.parse(localStorage.getItem("techplay.gw2.told") ?? "{}")); } catch { /* private mode */ } }, []);

  const quests = useMemo(() => advise(snap, { goal }).steps.filter((s) => !(s.ask && ["yes", "no"].includes(told[s.subject]))).slice(0, 6), [snap, goal, told]);
  const cur: Step | undefined = quests[Math.min(at, quests.length - 1)];
  const choose = (g: string) => { const n = goal === g ? null : g; setGoal(n); setAt(0); play(480); try { if (n) localStorage.setItem("techplay.gw2.goal", n); else localStorage.removeItem("techplay.gw2.goal"); } catch { /* private mode */ } };
  const answer = (s: Step, a: string) => { const n = { ...told, [s.subject]: a }; setTold(n); try { localStorage.setItem("techplay.gw2.told", JSON.stringify(n)); } catch { /* private mode */ } };
  const move = (d: number) => { setAt((i) => (Math.min(i, quests.length - 1) + d + quests.length) % quests.length); play(520); };
  const moveR = useRef(move); moveR.current = move;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (document.querySelector("dialog[open]") || e.target instanceof HTMLInputElement) return; if (e.key === "ArrowDown") { e.preventDefault(); moveR.current(1); } else if (e.key === "ArrowUp") { e.preventDefault(); moveR.current(-1); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  const pad = usePad({ left: () => {}, right: () => {}, up: () => moveR.current(-1), down: () => moveR.current(1), a: () => {}, x: () => {}, y: () => {} });

  const row = (s: Step, i: number) => (
    <li key={s.subject}>
      <button type="button" aria-pressed={s === cur} onClick={() => { setAt(i); play(520); }}>
        {s.icon ? <img src={s.icon} alt="" width={44} height={44} loading="lazy" /> : <img src={`/gw2/${ART[s.domain] ?? "dashboard"}.webp`} alt="" width={44} height={44} loading="lazy" className="is-art" />}
        <span><b>{s.title}</b><small>{CONFIDENCE[s.confidence]}{s.blockers.length ? ". Something stands in the way" : ""}</small></span>
      </button>
    </li>
  );

  return (
    <main id="main" className="tyr">
      <Banner art="next" on="What next" title="What should I do next?" line="Three things worth doing, and three more if none of those is it. Each one says how sure we are and what stands in the way." />
      <div className="wrap tyr__next">
        <SampleNote />
        <section aria-labelledby="tyr-goal">
          <h2 id="tyr-goal" className="tyr__h">What are you working towards?</h2>
          <ul className="tyr__goals">{GOALS.map(([k, l]) => <li key={k}><button type="button" aria-pressed={goal === k} onClick={() => choose(k)}>{l}</button></li>)}</ul>
          {goal && <p className="tyr__fine">Tonight's plan follows this goal too.</p>}
        </section>

        {quests.length === 0 ? <p className="tyr__none">Nothing is outstanding on this account.</p> : (
          <div className="tyr__ql">
            <div>
              <h2 className="tyr__h">Do these first</h2>
              <ol className="tyr__qs">{quests.slice(0, 3).map((s, i) => row(s, i))}</ol>
              {quests.length > 3 && <><h2 className="tyr__h">Or instead</h2><ol className="tyr__qs">{quests.slice(3).map((s, i) => row(s, i + 3))}</ol></>}
              <ul className="tyr__keys2 trk__h"><li><Key k="↑" pad={pad} g="LS" /><Key k="↓" pad={pad} g="LS" />Move</li><li><button type="button" className="trk__so" aria-pressed={on} onClick={flip}>Sound {on ? "on" : "off"}</button></li></ul>
            </div>
            {cur && (
              <article className="tyr__q" key={cur.subject} aria-live="polite">
                <div className="tyr__qa">{cur.background ? <img src={cur.background} alt="" /> : <img src={`/gw2/${ART[cur.domain] ?? "dashboard"}.webp`} alt="" />}<small className="tyr__cr">Art © ArenaNet</small></div>
                <div className="tyr__qb">
                  <h3>{cur.title}</h3>
                  <dl><div><dt>How sure</dt><dd>{CONFIDENCE[cur.confidence]}</dd></div><div><dt>Effort</dt><dd>{BAND[cur.band]}</dd></div>{cur.lo !== null && <div><dt>Our estimate</dt><dd>{cur.stops ? `${cur.lo}–${cur.hi} min a stop` : `${cur.lo}–${cur.hi} min`}</dd></div>}</dl>
                  <p>{cur.body}</p>
                  {cur.progress && <div className="tyr__bar2"><span>{nf(cur.progress.current)} of {nf(cur.progress.target)}{cur.progress.unit ? ` ${cur.progress.unit}` : ""}</span><i><u style={{ width: `${cur.progress.current / cur.progress.target * 100}%` }} /></i></div>}
                  {cur.left && <><h4>Still to do, in the game's own words</h4><ul className="tyr__left">{cur.left.map((t) => <li key={t}>{t}</li>)}</ul></>}
                  {cur.stops && <><h4>Where</h4><p>{cur.stops.length} spots in {cur.stops[0].map}, starting at {cur.stops[0].wp}. <a href="/gw2">See the route on the map</a></p></>}
                  {cur.blockers.map((b) => <p key={b} className="tyr__blk">{b}</p>)}
                  {cur.ask && (
                    <div className="tyr__ask"><h4>Tell us, and we will stop guessing</h4>
                      <ul>{[["yes", "Yes, on purpose"], ["unsure", "Not sure"], ["no", "No"]].map(([v, l]) => <li key={v}><button type="button" aria-pressed={told[cur.subject] === v} onClick={() => answer(cur, v)}>{l}</button></li>)}</ul>
                    </div>
                  )}
                  {cur.rewards.length > 0 && <ul className="tyr__rw">{cur.rewards.flatMap((r, i) => REWARD[r.kind] ? [<li key={i}>{REWARD[r.kind].one(r)}</li>] : [])}</ul>}
                  <p className="tyr__lk">{cur.action && <a href={cur.action.href}>{cur.action.label}</a>}{cur.wiki && <a href={cur.wiki} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</p>
                </div>
              </article>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
