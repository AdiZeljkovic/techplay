"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Key, usePad, useTick } from "@/components/GameUi";
import { useAccount } from "./Account";
import { advise, AVOID, CONFIDENCE, plan, priorities, REWARD, TIMES, type Step, type Stop } from "./advisor";
import { SampleNote, Tabs } from "./Frame";
import { Resets } from "./Resets";
import { Tyria, type Pin } from "./Tyria";

type Move = { key: string; step: Step; stop?: Stop; of?: [number, number] };
const today = () => new Date().toISOString().slice(0, 10);
const span = (s: Step) => s.lo === null ? "No estimate" : `≈${s.lo}–${s.hi} min`;
const place = (s: Step) => s.domain === "masteries" || s.rule === "vault-unclaimed-acclaim" ? "From anywhere" : "No fixed spot";
const nf = (n: number) => n.toLocaleString("en-GB");
const rw = (s: Step) => s.rewards.flatMap((r, i) => REWARD[r.kind] ? [<li key={i}>{REWARD[r.kind].one(r)}</li>] : []);

export function Tonight({ season }: { season: { title: string; end: string } | null }) {
  const { snap } = useAccount();
  const [minutes, setMinutes] = useState<number | null>(60), [avoid, setAvoid] = useState<string[]>([]), [goal, setGoal] = useState<string | null>(null);
  const [walking, setWalking] = useState(false), [done, setDone] = useState<Set<string>>(new Set()), [skipped, setSkipped] = useState<Set<string>>(new Set()), [open, setOpen] = useState<string | null>(null), [copied, setCopied] = useState(false), [wide, setWide] = useState(true);
  const { on, flip, play } = useTick();
  const panel = useRef<HTMLDivElement>(null), [left, setLeft] = useState(520);
  const slot = `techplay.gw2.walk.${snap.source}.${today()}`;

  useEffect(() => { try { setGoal(localStorage.getItem("techplay.gw2.goal")); setDone(new Set(JSON.parse(localStorage.getItem(slot) ?? "[]"))); } catch { /* private mode */ } }, [slot]);
  useEffect(() => { const m = matchMedia("(min-width: 1100px)"), f = () => setWide(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  useEffect(() => { const el = panel.current; if (!el) return; const ro = new ResizeObserver(() => setLeft(wide ? el.getBoundingClientRect().right : 0)); ro.observe(el); return () => ro.disconnect(); }, [wide]);

  const ranked = useMemo(() => advise(snap, { goal, avoid, minutes }).steps, [snap, goal, avoid, minutes]);
  const p = useMemo(() => plan(ranked, minutes), [ranked, minutes]);
  const moves = useMemo(() => p.steps.flatMap((s): Move[] => s.stops ? s.stops.map((x, i) => ({ key: `${s.subject}:${x.id}`, step: s, stop: x, of: [i + 1, s.stops!.length] })) : [{ key: s.subject, step: s }]), [p]);
  const pins = useMemo<Pin[]>(() => moves.flatMap((m, i) => m.stop ? [{ ...m.stop, n: i + 1, done: done.has(m.key) }] : []), [moves, done]);
  const left2 = moves.filter((m) => !done.has(m.key) && !skipped.has(m.key));
  const cur = walking ? left2[0] : undefined, finished = walking && !cur;
  const focus = cur?.stop ? pins.findIndex((x) => x.id === cur.stop!.id) : null;
  const shelf = (snap.vault ?? []).filter((o) => o.current < o.target), pr = priorities(snap);
  const pos = cur ? moves.indexOf(cur) + 1 : moves.length;

  const save = (s: Set<string>) => { try { localStorage.setItem(slot, JSON.stringify([...s])); } catch { /* private mode */ } };
  const mark = useCallback(() => { if (!cur) return; const n = new Set(done); n.add(cur.key); setDone(n); save(n); setCopied(false); play(760); }, [cur, done, play]); // eslint-disable-line react-hooks/exhaustive-deps
  const skip = useCallback(() => { if (!cur) return; setSkipped(new Set(skipped).add(cur.key)); setCopied(false); play(340); }, [cur, skipped, play]);
  const copy = useCallback(async () => { const c = cur?.stop?.code; if (!c) return; try { await navigator.clipboard.writeText(c); setCopied(true); play(620); } catch { /* the code is on screen */ } }, [cur, play]);
  const start = useCallback(() => { if (moves.length) { setSkipped(new Set()); setWalking(true); play(520); } }, [moves, play]);
  const reset = () => { const n = new Set<string>(); setDone(n); save(n); setSkipped(new Set()); setWalking(false); };
  const pick = (m: number | null) => { setMinutes(m); setWalking(false); setOpen(null); play(440); };
  const stepTime = (d: number) => { const l = TIMES.map(([m]) => m as number | null), i = l.indexOf(minutes); pick(l[(i + d + l.length) % l.length]); };

  const live = useRef({ start, mark, skip, copy, walking, finished, stepTime }); live.current = { start, mark, skip, copy, walking, finished, stepTime };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const L = live.current;
      if (/^[1-4]$/.test(e.key) && !L.walking) { pick(TIMES[+e.key - 1][0]); return; }
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) { e.preventDefault(); if (L.walking) L.mark(); else L.start(); }
      else if (L.walking && e.key.toLowerCase() === "c") L.copy();
      else if (L.walking && e.key.toLowerCase() === "x") L.skip();
      else if (e.key === "Escape") setWalking(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pad = usePad({ left: () => { if (!live.current.walking) live.current.stepTime(-1); }, right: () => { if (!live.current.walking) live.current.stepTime(1); }, a: () => live.current.walking ? live.current.mark() : live.current.start(), x: () => live.current.skip(), y: () => live.current.copy() });

  return (
    <main id="main" className="tyr">
      <section className="tyr__st" aria-label="Tonight">
        <Tyria pins={pins} focus={focus !== null && focus >= 0 ? focus : null} left={left} />
        <div className="tyr__top wrap"><Tabs on="Tonight" /></div>
        <small className="tyr__cr">Map © ArenaNet</small>

        <div className="tyr__log" ref={panel}>
          {!walking && (
            <>
              <h1>How long do you have tonight?</h1>
              <ul className="tyr__t" aria-label="Time you have">
                {TIMES.map(([m, l], i) => <li key={l}><button type="button" aria-pressed={minutes === m} onClick={() => pick(m)}><kbd>{i + 1}</kbd><span>{l}</span></button></li>)}
              </ul>
              <div className="tyr__no"><span id="tyr-no">Not tonight</span><ul aria-labelledby="tyr-no">{AVOID.map(([d, l]) => <li key={d}><button type="button" aria-pressed={avoid.includes(d)} onClick={() => { setAvoid((a) => a.includes(d) ? a.filter((x) => x !== d) : [...a, d]); setWalking(false); }}>{l}</button></li>)}</ul></div>
              {p.steps.length === 0 ? <p className="tyr__none">Nothing fits that time right now. Try a longer session, or leave less out.</p> : (
                <ol className="tyr__plan">
                  {p.steps.map((s, i) => {
                    const isOpen = open === s.subject, finishedStep = s.stops ? s.stops.every((x) => done.has(`${s.subject}:${x.id}`)) : done.has(s.subject);
                    return (
                      <li key={s.subject} className={`${isOpen ? "is-open" : ""}${finishedStep ? " is-done" : ""}`}>
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.subject)}>
                          <i aria-hidden="true">{i + 1}</i>
                          <span><b>{s.title}</b><small>{span(s)}. {s.stops ? `${s.stops.length} ${s.stops.length === 1 ? "stop" : "stops"} on the map` : place(s)}. {CONFIDENCE[s.confidence]}</small></span>
                        </button>
                        {isOpen && (
                          <div className="tyr__more">
                            <p>{s.body}</p>
                            {s.blockers.map((b) => <p key={b} className="tyr__blk">{b}</p>)}
                            {rw(s).length > 0 && <ul className="tyr__rw">{rw(s)}</ul>}
                            <p className="tyr__lk">{s.action && <a href={s.action.href}>{s.action.label}</a>}{s.wiki && <a href={s.wiki} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</p>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
              <div className="tyr__cta">
                <button type="button" className="tyr__go" onClick={start} disabled={!moves.length}><Key k="Enter" pad={pad} g="A" />Set off</button>
                <p>{p.free !== null ? `${p.spent} minutes planned${p.free > 0 ? `, ${p.free} left for whatever you feel like` : ""}.` : "No clock on this one."} The times are our estimates. The game reports the length of nothing.</p>
              </div>
            </>
          )}

          {cur && (
            <div className="tyr__now" aria-live="polite">
              <p className="tyr__pos">Stop {pos} of {moves.length}<button type="button" className="tyr__txt" onClick={() => setWalking(false)}>Back to the plan</button></p>
              <h1>{cur.stop ? `Mastery insight in ${cur.stop.map}` : cur.step.title}</h1>
              <p>{cur.stop ? `Stop ${cur.of![0]} of ${cur.of![1]} on this map. Pays one mastery point.` : cur.step.body}</p>
              {cur.step.left && <ul className="tyr__left">{cur.step.left.map((t) => <li key={t}>{t}</li>)}</ul>}
              {cur.step.blockers.map((b) => <p key={b} className="tyr__blk">{b}</p>)}
              {!cur.stop && rw(cur.step).length > 0 && <ul className="tyr__rw">{rw(cur.step)}</ul>}
              {cur.stop?.code && (
                <div className="tyr__wp">
                  <span><b>{cur.stop.wp}</b><small>{nf(cur.stop.far ?? 0)} units from the spot. Paste the code in game chat and click it.</small></span>
                  <button type="button" onClick={copy}><Key k="C" pad={pad} g="Y" />{copied ? "Copied" : cur.stop.code}</button>
                </div>
              )}
              <div className="tyr__do"><button type="button" className="tyr__go" onClick={mark}><Key k="Enter" pad={pad} g="A" />Done</button><button type="button" className="tyr__sk" onClick={skip}><Key k="X" pad={pad} g="X" />Skip for now</button></div>
              <ol className="tyr__ticks" aria-hidden="true">{moves.map((m) => <li key={m.key} className={done.has(m.key) ? "is-done" : m === cur ? "is-on" : ""} />)}</ol>
            </div>
          )}

          {finished && (
            <div className="tyr__now" aria-live="polite">
              <h1>That is the evening.</h1>
              {p.rewards.length > 0 && <ul className="tyr__sum">{p.rewards.map((r) => <li key={r.kind}><b>{r.amount !== undefined ? `+${nf(r.amount)}` : r.names?.join(", ")}</b><span>{REWARD[r.kind]?.total}</span></li>)}</ul>}
              <p>{done.size} of {moves.length} stops done. What the plan pays if every stop was finished. Gold is not counted, because no step knows it.</p>
              <div className="tyr__do"><button type="button" className="tyr__go" onClick={reset}>Plan another evening</button></div>
            </div>
          )}
        </div>

        <ul className="tyr__keys trk__h">
          <li><Key k="1" pad={pad} g="LS" /><Key k="4" pad={pad} g="LS" />Time</li>
          <li><Key k="Enter" pad={pad} g="A" />{walking ? "Done" : "Set off"}</li>
          {walking && <li><Key k="C" pad={pad} g="Y" />Copy waypoint</li>}
          <li><button type="button" className="trk__so" aria-pressed={on} onClick={flip}>Sound {on ? "on" : "off"}</button></li>
        </ul>
      </section>

      <div className="wrap tyr__below">
        <SampleNote />
        <div className="tyr__cols">
          <section className="tyr__sec">
            <h2>Open right now</h2>
            {season && <p className="tyr__sub">{season.title} ends {new Date(season.end).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</p>}
            {snap.vault === null ? <p>We have not read your vault. It needs the progression permission on your key.</p> : shelf.length === 0 ? <p>Everything is done for this period.</p> : (
              <ul className="tyr__vault">{shelf.map((o) => <li key={`${o.period}${o.id}`}><span>{o.title}<small>{o.period === "weekly" ? "This week" : "Today"}, {o.current} of {o.target}</small></span><b>+{o.acclaim}</b><i><u style={{ width: `${o.current / o.target * 100}%` }} /></i></li>)}</ul>
            )}
          </section>
          <section className="tyr__sec">
            <h2>What tonight moves</h2>
            {pr.length === 0 ? <p>Nothing is outstanding right now.</p> : <ul className="tyr__pr">{pr.map((x) => <li key={x.key}><span>{x.label}{x.note && <small>{x.note}</small>}</span><b>{nf(x.current)} / {nf(x.target)}</b><i><u style={{ width: `${x.current / x.target * 100}%` }} /></i></li>)}</ul>}
            {p.rewards.length > 0 && <><h3>What the plan pays</h3><ul className="tyr__sum">{p.rewards.map((r) => <li key={r.kind}><b>{r.amount !== undefined ? `+${nf(r.amount)}` : r.names?.join(", ")}</b><span>{REWARD[r.kind]?.total}</span></li>)}</ul><p className="tyr__fine">Gold is not counted, because no step knows it.</p></>}
          </section>
          <section className="tyr__sec">
            <h2>If you have extra time</h2>
            {p.extra.length === 0 ? <p>That is everything the advisor has for this account.</p> : <ul className="tyr__ex">{p.extra.map((s) => <li key={s.subject}><b>{s.title}</b><small>{span(s)}. {CONFIDENCE[s.confidence]}</small></li>)}</ul>}
          </section>
        </div>
        <Resets />
      </div>
    </main>
  );
}
