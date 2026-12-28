"use client";
import { useEffect, useRef, useState } from "react";
import { Key, usePad, useTick } from "@/components/GameUi";
import { refresh, say, send, useApi, why } from "@/lib/client";
import { Gate, Notice, useAccount, useGw2 } from "./Account";
import { CONFIDENCE, EFFORT, REWARD } from "./advisor";
import { Banner } from "./Frame";
import { nf } from "./hero";
import type { Gw2Dashboard, Gw2GoalOption, Gw2OpenQuestion, Recommendation } from "./types";

const ART: Record<string, string> = { vault: "vault", masteries: "masteries", achievements: "achievements", gear: "ascended", fractals: "fractals", mounts: "mounts" };
const SAYS = [["yes", "Yes"], ["unsure", "Not sure"], ["no", "No"]] as const;

/* Things no key can show, asked once and kept with the account. An answer changes the advice above it. */
function Ask({ o }: { o: Gw2OpenQuestion }) {
  const [to, setTo] = useState<string | null>(null);
  const answer = async (a: string) => {
    if (to) return; setTo(a);
    try { await send("/gw2/confirm", { method: "POST", body: { subject: o.subject, answer: a } }); say("Noted."); await refresh("/gw2/"); } catch (e) { say(why(e), "bad"); } finally { setTo(null); }
  };
  return (
    <div className="tyr__ask"><h4>{o.question}</h4><p className="tyr__fine">{o.why}</p>
      <ul>{SAYS.map(([v, l]) => <li key={v}><button type="button" disabled={!!to} aria-pressed={(to ?? o.answer) === v} onClick={() => void answer(v)}>{l}</button></li>)}</ul>
    </div>
  );
}

export function Next() {
  const { state } = useAccount(), q = useGw2<Gw2Dashboard>("/gw2/dashboard", { keep: true }), d = q.data;
  const goals = useApi<{ data?: Gw2GoalOption[] }>(state === "ready" ? "/gw2/goals" : null).data?.data ?? [];
  const [at, setAt] = useState(0), [flipping, setFlipping] = useState<string | null>(null);
  const { on, flip, play } = useTick();

  const pins = d?.pins ?? [], inUse = goals.find((x) => x.slug === d?.goal_in_use), first = d?.advice.headline ?? [], quests = [...first, ...(d?.advice.alternatives ?? [])];
  const cur: Recommendation | undefined = quests[Math.min(at, quests.length - 1)];
  const pinned = (g: string) => (flipping === g) !== pins.some((p) => p.slug === g);
  const choose = async (g: string) => {
    if (flipping) return; const off = pins.some((p) => p.slug === g); setFlipping(g); setAt(0); play(480);
    try { await send(off ? `/gw2/pins/${g}` : "/gw2/pins", off ? { method: "DELETE" } : { method: "POST", body: { goal: g } }); await refresh("/gw2/"); } catch (e) { say(why(e), "bad"); } finally { setFlipping(null); }
  };
  const move = (n: number) => { if (!quests.length) return; setAt((i) => (Math.min(i, quests.length - 1) + n + quests.length) % quests.length); play(520); };
  const moveR = useRef(move); moveR.current = move;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (document.querySelector("dialog[open]") || e.target instanceof HTMLInputElement) return; if (e.key === "ArrowDown") { e.preventDefault(); moveR.current(1); } else if (e.key === "ArrowUp") { e.preventDefault(); moveR.current(-1); } };
    if (!quests.length) return;
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [quests.length]);
  const pad = usePad({ left: () => {}, right: () => {}, up: () => moveR.current(-1), down: () => moveR.current(1), a: () => {}, x: () => {}, y: () => {} });

  const row = (s: Recommendation, i: number) => (
    <li key={s.subject}>
      <button type="button" aria-pressed={s === cur} onClick={() => { setAt(i); play(520); }}>
        {s.details?.icon ? <img src={s.details.icon} alt="" width={44} height={44} loading="lazy" /> : <img src={`/gw2/${ART[s.domain] ?? "dashboard"}.webp`} alt="" width={44} height={44} loading="lazy" className="is-art" />}
        <span><b>{s.title}</b><small>{CONFIDENCE[s.confidence]}{s.blockers.length ? ". Something stands in the way" : ""}</small></span>
      </button>
    </li>
  );
  const x = cur?.details, left = (x?.steps_remaining ?? []).flatMap((s) => s.text ? [s.text] : []);

  return (
    <main id="main" className="tyr">
      <Banner art="next" on="What next" title="What should I do next?" line="Three things worth doing, and three more if none of those is it. Each one says how sure we are and what stands in the way." />
      <div className="wrap tyr__next">
        {!d ? <Gate q={q} what="Advice built from your own account: what is worth doing now, how sure we are, and what stands in the way." /> : <>
          <Notice />
          {goals.length > 0 && (
            <section aria-labelledby="tyr-goal">
              <h2 id="tyr-goal" className="tyr__h">What are you working towards?</h2>
              <ul className="tyr__goals">{goals.map((o) => <li key={o.slug}><button type="button" title={o.summary ?? undefined} disabled={!!flipping} aria-pressed={pinned(o.slug)} onClick={() => void choose(o.slug)}>{o.title}</button></li>)}</ul>
              {inUse && <p className="tyr__fine">{pins.length > 1 ? `The advice follows the one you picked last: ${inUse.title}. ` : ""}Tonight's plan follows this goal too.</p>}
            </section>
          )}

          {quests.length === 0 || !cur ? <p className="tyr__none">Nothing is outstanding on this account.</p> : (
            <div className="tyr__ql" aria-busy={!!flipping}>
              <div>
                <h2 className="tyr__h">Do these first</h2>
                <ol className="tyr__qs">{first.map((s, i) => row(s, i))}</ol>
                {quests.length > first.length && <><h2 className="tyr__h">Or instead</h2><ol className="tyr__qs">{quests.slice(first.length).map((s, i) => row(s, i + first.length))}</ol></>}
                <ul className="tyr__keys2 trk__h"><li><Key k="↑" pad={pad} g="LS" /><Key k="↓" pad={pad} g="LS" />Move</li><li><button type="button" className="trk__so" aria-pressed={on} onClick={flip}>Sound {on ? "on" : "off"}</button></li></ul>
              </div>
              <article className="tyr__q" key={cur.subject} aria-live="polite">
                <div className="tyr__qa"><img src={x?.background ?? `/gw2/${ART[cur.domain] ?? "dashboard"}.webp`} alt="" /><small className="tyr__cr">Art © ArenaNet</small></div>
                <div className="tyr__qb">
                  <h3>{cur.title}</h3>
                  <dl><div><dt>How sure</dt><dd>{CONFIDENCE[cur.confidence]}</dd></div>{cur.effort && <div><dt>Effort</dt><dd>{EFFORT[cur.effort]}</dd></div>}{cur.minutes_low != null && <div><dt>Our estimate</dt><dd>{cur.minutes_low}–{cur.minutes_high} min</dd></div>}</dl>
                  <p>{cur.body}</p>
                  {x?.progress && <div className="tyr__bar2"><span>{nf(x.progress.current)} of {nf(x.progress.target)}{x.progress.unit ? ` ${x.progress.unit}` : ""}</span><i><u style={{ width: `${Math.min(100, x.progress.current / Math.max(1, x.progress.target) * 100)}%` }} /></i></div>}
                  {left.length > 0 && <><h4>Still to do, in the game's own words</h4><ul className="tyr__left">{left.map((t) => <li key={t}>{t}</li>)}</ul></>}
                  {cur.blockers.map((b) => <p key={b} className="tyr__blk">{b}</p>)}
                  {(x?.rewards?.length ?? 0) > 0 && <ul className="tyr__rw">{x!.rewards!.flatMap((r, i) => REWARD[r.kind] ? [<li key={i}>{REWARD[r.kind].one(r)}</li>] : [])}</ul>}
                  <p className="tyr__lk">{x?.action && <a href={x.action.href}>{x.action.label}</a>}{x?.wiki && <a href={x.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</p>
                </div>
              </article>
            </div>
          )}

          {d.open_questions.length > 0 && (
            <section className="tyr__gap2" aria-labelledby="tyr-ask">
              <h2 id="tyr-ask" className="tyr__h">Tell us, and we will stop guessing</h2>
              <p className="tyr__fine">The game's API does not say these, so only you can.</p>
              {d.open_questions.map((o) => <Ask key={o.subject} o={o} />)}
            </section>
          )}
        </>}
      </div>
    </main>
  );
}