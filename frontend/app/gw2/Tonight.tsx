"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Key, usePad, useTick } from "@/components/GameUi";
import { say, send, why } from "@/lib/client";
import { Gate, Notice, useAccount, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { AVOID, CONFIDENCE, DEFAULT_MINUTES, REWARD, TIMES, walk, type Stop } from "./advisor";
import { Tabs } from "./Frame";
import { nf } from "./hero";
import { Resets } from "./Resets";
import type { Gw2Masteries, Gw2Tonight, SessionStep } from "./types";
import { Tyria, type Pin } from "./Tyria";

type Step = SessionStep & { stops?: Stop[] };
type Move = { key: string; step: Step; stop?: Stop; of?: [number, number] };
const today = () => new Date().toISOString().slice(0, 10);
const span = (s: Step) => s.minutes_low === null ? "No estimate" : `≈${s.minutes_low}–${s.minutes_high} min`;
const place = (s: Step) => s.domain === "masteries" || s.key === "vault-unclaimed-acclaim" ? "From anywhere" : "No fixed spot";
const rw = (s: Step) => (s.rewards ?? []).flatMap((r, i) => REWARD[r.kind] ? [<li key={i}>{REWARD[r.kind].one(r)}</li>] : []);

/* The evening's route: the insights this account still lacks on one map, nearest a waypoint first. The server names them region by
   region; a region whose spare points buy nothing yet goes first, because that is where another point changes something. */
function route(m: Gw2Masteries | null | undefined, minutes: number | null): Step | null {
  const found = (m?.regions ?? []).filter((r) => r.points_needed > 0).flatMap((r) => {
    const by = new Map<number, Stop[]>();
    for (const p of r.points_to_get) if (p.kind === "insight" && p.coord) by.set(p.map_id, [...(by.get(p.map_id) ?? []), { id: p.id, at: p.coord, wp: p.waypoint, code: p.chat_link, far: p.distance, map: p.map }]);
    return [...by].map(([id, stops]) => ({ id, stops, region: r.region, short: !r.tracks.some((t) => t.affordable), open: r.zones.find((z) => z.id === id) }));
  }).sort((a, b) => Number(b.short) - Number(a.short) || b.stops.length - a.stops.length || a.id - b.id)[0];
  if (!found) return null;
  const n = Math.min(found.stops.length, minutes === null ? 8 : Math.max(2, Math.floor(minutes / 15))), stops = walk(found.stops.slice(0, n)), left = found.open && found.open.collected !== null ? found.open.total - found.open.collected : found.stops.length;
  return { key: "insights-on-map", subject: `map:${found.id}`, domain: "masteries", title: `Collect ${stops.length} mastery ${stops.length === 1 ? "insight" : "insights"} in ${stops[0].map}`, body: `${left} ${left === 1 ? "insight is" : "insights are"} still open on this map, and each one pays a ${found.region} mastery point. Every stop is a real spot with the nearest waypoint beside it.`, confidence: "confirmed", effort: "quick", blockers: [], minutes_low: null, minutes_high: null, starts_at: null, costs: null, rewards: [{ kind: "mastery_point", amount: stops.length }], stops };
}

export function Tonight() {
  const { state } = useAccount();
  const [minutes, setMinutes] = useState<number | null>(DEFAULT_MINUTES), [avoid, setAvoid] = useState<string[]>([]);
  const q = useGw2<Gw2Tonight>(`/gw2/tonight?${[minutes ? `minutes=${minutes}` : "", ...avoid.map((d) => `avoid[]=${d}`)].filter(Boolean).join("&")}`, { keep: true }), t = q.data;
  const m = useGw2<Gw2Masteries>("/gw2/masteries").data;
  const [walking, setWalking] = useState(false), [ticked, setTicked] = useState<Set<string> | null>(null), [skipped, setSkipped] = useState<Set<string>>(new Set()), [open, setOpen] = useState<string | null>(null), [copied, setCopied] = useState(false), [wide, setWide] = useState(true);
  const { on, flip, play } = useTick();
  const panel = useRef<HTMLDivElement>(null), [left, setLeft] = useState(520);

  useEffect(() => { const w = matchMedia("(min-width: 1100px)"), f = () => setWide(w.matches); f(); w.addEventListener("change", f); return () => w.removeEventListener("change", f); }, []);
  useEffect(() => { const el = panel.current; if (!el) return; const ro = new ResizeObserver(() => setLeft(wide ? el.getBoundingClientRect().right : 0)); ro.observe(el); return () => ro.disconnect(); }, [wide]);

  /* What was ticked off tonight lives on the server until the daily reset, so a walk begun here goes on somewhere else */
  const kept = useMemo(() => new Set(t?.done_tonight ?? []), [t]), done = ticked ?? kept;
  const steps = useMemo<Step[]>(() => {
    if (!t) return [];
    const walkable = avoid.includes("masteries") || (t.plan.unaccounted !== null && t.plan.unaccounted < 10) ? null : route(m, minutes);
    return [...t.plan.steps, ...(walkable ? [walkable] : [])];
  }, [t, m, avoid, minutes]);
  const moves = useMemo(() => steps.flatMap((s): Move[] => s.stops ? s.stops.map((x, i) => ({ key: `insight:${x.id}`, step: s, stop: x, of: [i + 1, s.stops!.length] })) : [{ key: s.subject, step: s }]), [steps]);
  const pins = useMemo<Pin[]>(() => moves.flatMap((x, i) => x.stop ? [{ ...x.stop, n: i + 1, done: done.has(x.key) }] : []), [moves, done]);
  const left2 = moves.filter((x) => !done.has(x.key) && !skipped.has(x.key));
  const cur = walking ? left2[0] : undefined, finished = walking && !cur;
  const focus = cur?.stop ? pins.findIndex((x) => x.id === cur.stop!.id) : null;
  const pos = cur ? moves.indexOf(cur) + 1 : moves.length;

  /* Written one after the other, so an older list never lands on top of a newer one */
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const save = (next: Set<string>, undo: Set<string>) => {
    setTicked(next);
    let keys = [...next]; while (keys.join(",").length > 480) keys = keys.slice(1);
    line.current = line.current.then(() => send("/gw2/confirm", { method: "POST", body: { subject: "tonight", answer: "yes", note: `${today()}|${keys.join(",")}` } })).catch((e) => { setTicked(undo); say(why(e), "bad"); });
  };
  const mark = () => { if (!cur) return; save(new Set(done).add(cur.key), done); setCopied(false); play(760); };
  const skip = () => { if (!cur) return; setSkipped(new Set(skipped).add(cur.key)); setCopied(false); play(340); };
  const copy = async () => { const c = cur?.stop?.code; if (!c) return; try { await navigator.clipboard.writeText(c); setCopied(true); play(620); } catch { say("Your browser did not let us copy. The code is on the button.", "bad"); } };
  const start = useCallback(() => { if (moves.length) { setSkipped(new Set()); setWalking(true); play(520); } }, [moves, play]);
  const reset = () => { save(new Set(), done); setSkipped(new Set()); setWalking(false); };
  const pick = (n: number | null) => { setMinutes(n); setWalking(false); setOpen(null); play(440); };
  const stepTime = (d: number) => { const l = TIMES.map(([n]) => n as number | null), i = l.indexOf(minutes); pick(l[(i + d + l.length) % l.length]); };

  const live = useRef({ start, mark, skip, copy, walking, finished, stepTime, on: !!t }); live.current = { start, mark, skip, copy, walking, finished, stepTime, on: !!t };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const L = live.current; if (!L.on) return;
      if (/^[1-4]$/.test(e.key) && !L.walking) { pick(TIMES[+e.key - 1][0]); return; }
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) { e.preventDefault(); if (L.walking) L.mark(); else L.start(); }
      else if (L.walking && e.key.toLowerCase() === "c") void L.copy();
      else if (L.walking && e.key.toLowerCase() === "x") L.skip();
      else if (e.key === "Escape") setWalking(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pad = usePad({ left: () => { if (live.current.on && !live.current.walking) live.current.stepTime(-1); }, right: () => { if (live.current.on && !live.current.walking) live.current.stepTime(1); }, a: () => live.current.walking ? live.current.mark() : live.current.start(), x: () => live.current.skip(), y: () => void live.current.copy() });

  const p = t?.plan, sums = (p?.rewards ?? []).filter((r) => REWARD[r.kind]), free = p?.unaccounted ?? null, routed = steps.some((s) => s.stops);
  const Pays = () => <ul className="tyr__sum">{sums.map((r) => <li key={r.kind} className={r.amount === undefined ? "is-names" : undefined}><b>{r.amount !== undefined ? `+${nf(r.amount)}` : r.names?.join(", ")}</b><span>{REWARD[r.kind].total}</span></li>)}</ul>;
  return (
    <main id="main" className="tyr">
      <section className="tyr__st" aria-label="Tonight">
        <Tyria pins={pins} focus={focus !== null && focus >= 0 ? focus : null} left={left} />
        <div className="tyr__top wrap"><Tabs on="Tonight" /></div>
        <small className="tyr__cr">Map © ArenaNet</small>

        <div className="tyr__log" ref={panel}>
          {!t || !p ? <><h1>How long do you have tonight?</h1><div className="tyr__scroll"><Gate q={q} what="Say how long you have and get an ordered evening out of what your own account still has open, with its mastery insights as a route on this map." />{state === "guest" && <p className="tyr__lk"><a href="/gw2/database">Recipes and masteries, no account needed</a><a href="/gw2/guides">Read the guides</a></p>}</div></> : !walking && (
            <>
              <h1>How long do you have tonight?</h1>
              <ul className="tyr__t" aria-label="Time you have">
                {TIMES.map(([n, l], i) => <li key={l}><button type="button" aria-pressed={minutes === n} onClick={() => pick(n)}><kbd>{i + 1}</kbd><span>{l}</span></button></li>)}
              </ul>
              <div className="tyr__no"><span id="tyr-no">Not tonight</span><ul aria-labelledby="tyr-no">{AVOID.map(([d, l]) => <li key={d}><button type="button" aria-pressed={avoid.includes(d)} onClick={() => { setAvoid((a) => a.includes(d) ? a.filter((x) => x !== d) : [...a, d]); setWalking(false); }}>{l}</button></li>)}</ul></div>
              {q.error && <p className="tyr__err" role="alert">{q.error.message}</p>}
              {steps.length === 0 ? <p className="tyr__none">Nothing fits that time right now. Try a longer session, or leave less out.</p> : (
                <ol className="tyr__plan" aria-busy={q.asking}>
                  {steps.map((s, i) => {
                    const isOpen = open === s.subject, over = s.stops ? s.stops.every((x) => done.has(`insight:${x.id}`)) : done.has(s.subject);
                    return (
                      <li key={s.subject} className={`${isOpen ? "is-open" : ""}${over ? " is-done" : ""}`}>
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.subject)}>
                          <i aria-hidden="true">{i + 1}</i>
                          <span><b>{s.title}</b><small>{span(s)}. {s.stops ? `${s.stops.length} ${s.stops.length === 1 ? "stop" : "stops"} on the map` : place(s)}. {CONFIDENCE[s.confidence]}</small></span>
                        </button>
                        {isOpen && (
                          <div className="tyr__more">
                            <p>{s.body}</p>
                            {s.blockers.map((b) => <p key={b} className="tyr__blk">{b}</p>)}
                            {rw(s).length > 0 && <ul className="tyr__rw">{rw(s)}</ul>}
                            {s.wiki && <p className="tyr__lk"><a href={s.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a></p>}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
              <div className="tyr__cta">
                <button type="button" className="tyr__go" onClick={start} disabled={!moves.length}><Key k="Enter" pad={pad} g="A" />Set off</button>
                <p>{free !== null ? `${p.accounted_for} minutes planned${free > 0 ? `, ${free} left for ${routed ? "the route and " : ""}whatever you feel like` : ""}.` : "No clock on this one."} The times are our estimates. The game reports the length of nothing.</p>
              </div>
            </>
          )}

          {cur && (
            <div className="tyr__now" aria-live="polite">
              <p className="tyr__pos">Stop {pos} of {moves.length}<button type="button" className="tyr__txt" onClick={() => setWalking(false)}>Back to the plan</button></p>
              <h1>{cur.stop ? `Mastery insight in ${cur.stop.map}` : cur.step.title}</h1>
              <p>{cur.stop ? `Stop ${cur.of![0]} of ${cur.of![1]} on this map. Pays one mastery point.` : cur.step.body}</p>
              {cur.step.blockers.map((b) => <p key={b} className="tyr__blk">{b}</p>)}
              {!cur.stop && rw(cur.step).length > 0 && <ul className="tyr__rw">{rw(cur.step)}</ul>}
              {cur.stop?.code && (
                <div className="tyr__wp">
                  <span><b>{cur.stop.wp}</b><small>{cur.stop.far !== null ? `${nf(cur.stop.far)} units from the spot. ` : ""}Paste the code in game chat and click it.</small></span>
                  <button type="button" onClick={() => void copy()}><Key k="C" pad={pad} g="Y" />{copied ? "Copied" : cur.stop.code}</button>
                </div>
              )}
              <div className="tyr__do"><button type="button" className="tyr__go" onClick={mark}><Key k="Enter" pad={pad} g="A" />Done</button><button type="button" className="tyr__sk" onClick={skip}><Key k="X" pad={pad} g="X" />Skip for now</button></div>
              <ol className="tyr__ticks" aria-hidden="true">{moves.map((x) => <li key={x.key} className={done.has(x.key) ? "is-done" : x === cur ? "is-on" : ""} />)}</ol>
            </div>
          )}

          {finished && (
            <div className="tyr__now" aria-live="polite">
              <h1>That is the evening.</h1>
              {sums.length > 0 && <Pays />}
              <p>{moves.filter((x) => done.has(x.key)).length} of {moves.length} stops done.{sums.length > 0 ? " What the plan pays if every step was finished, before any insights. Gold is not counted, because no step knows it." : ""}</p>
              <p className="tyr__fine">A tick here is your own note, kept until the daily reset. What the game counts comes with the next read.</p>
              <div className="tyr__do"><button type="button" className="tyr__go" onClick={reset}>Plan another evening</button></div>
            </div>
          )}
        </div>

        {t && (
          <ul className="tyr__keys trk__h">
            <li><Key k="1" pad={pad} g="LS" /><Key k="4" pad={pad} g="LS" />Time</li>
            <li><Key k="Enter" pad={pad} g="A" />{walking ? "Done" : "Set off"}</li>
            {walking && <li><Key k="C" pad={pad} g="Y" />Copy waypoint</li>}
            <li><button type="button" className="trk__so" aria-pressed={on} onClick={flip}>Sound {on ? "on" : "off"}</button></li>
          </ul>
        )}
      </section>

      {t && p && <>
        <TopAd />
        <div className="wrap tyr__below">
          <Notice today />
          <div className="tyr__cols">
            <section className="tyr__sec">
              <h2>Open right now</h2>
              {t.season && <p className="tyr__sub">{t.season.title ?? "This season"} ends {new Date(t.season.ends_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</p>}
              {!t.vault ? <p>We have not read your vault. It needs the progression permission on your key.</p> : t.vault.open.length === 0 ? <p>Everything is done for this period.</p> : (
                <ul className="tyr__vault">{t.vault.open.map((o) => <li key={`${o.period}${o.id}`}><span>{o.title}<small>{o.period === "weekly" ? "This week" : "Today"}, {o.current} of {o.target}</small></span><b>+{o.acclaim}</b><i><u style={{ width: `${o.current / Math.max(1, o.target) * 100}%` }} /></i></li>)}</ul>
              )}
            </section>
            <section className="tyr__sec">
              <h2>What tonight moves</h2>
              {t.priorities.length === 0 ? <p>Nothing is outstanding right now.</p> : <ul className="tyr__pr">{t.priorities.map((x) => <li key={x.key}><span>{x.label}{x.note && <small>{x.note}</small>}</span><b>{nf(x.current)} / {nf(x.target)}</b><i><u style={{ width: `${Math.min(100, x.current / Math.max(1, x.target) * 100)}%` }} /></i></li>)}</ul>}
              {sums.length > 0 && <><h3>What the plan pays</h3><Pays /><p className="tyr__fine">Gold is not counted, because no step knows it.</p></>}
            </section>
            <section className="tyr__sec">
              <h2>If you have extra time</h2>
              {p.if_you_have_longer.length === 0 ? <p>That is everything the advisor has for this account.</p> : <ul className="tyr__ex">{p.if_you_have_longer.map((s) => <li key={s.subject}><b>{s.title}</b><small>{span(s)}. {CONFIDENCE[s.confidence]}</small></li>)}</ul>}
            </section>
          </div>
          {t.today && <Resets today={t.today} />}
          <RailAd />
        </div>
      </>}
    </main>
  );
}