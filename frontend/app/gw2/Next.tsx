"use client";
import { useEffect, useRef, useState } from "react";
import { Key, usePad, useTick } from "@/components/GameUi";
import { refresh, say, send, useApi, why } from "@/lib/client";
import { Gate, Notice, useAccount, useGw2 } from "./Account";
import { CONFIDENCE, EFFORT, REWARD } from "./advisor";
import { Bar } from "./Bits";
import { Page } from "./Frame";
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
    <li><div><b>{o.question}</b><small>{o.why}</small></div>
      <ul className="chs" aria-label={o.question}>{SAYS.map(([v, l]) => <li key={v}><button type="button" disabled={!!to} aria-pressed={(to ?? o.answer) === v} onClick={() => void answer(v)}>{l}</button></li>)}</ul>
    </li>
  );
}

export function Next() {
  const { state } = useAccount(), q = useGw2<Gw2Dashboard>("/gw2/dashboard", { keep: true }), d = q.data;
  const goals = useApi<{ data?: Gw2GoalOption[] }>(state === "ready" ? "/gw2/goals" : null).data?.data ?? [];
  const [at, setAt] = useState(0), [flipping, setFlipping] = useState<string | null>(null);
  const { on, flip, play } = useTick(), card = useRef<HTMLElement>(null);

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

  /* Where the two plates stack, the answer to a tap opens below the screen */
  const reach = () => setTimeout(() => { const a = card.current; const r = a?.getBoundingClientRect(), l = a?.previousElementSibling?.getBoundingClientRect(); if (a && r && l && l.bottom <= r.top && r.top > innerHeight / 2) a.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, 60);
  const row = (s: Recommendation, i: number) => (
    <li key={s.subject}>
      <button type="button" aria-pressed={s === cur} onClick={() => { setAt(i); play(520); reach(); }}>
        <img src={s.details?.icon ?? `/gw2/${ART[s.domain] ?? "dashboard"}.webp`} alt="" width={48} height={48} loading="lazy" />
        <span><b>{s.title}</b><small>{CONFIDENCE[s.confidence]}{s.blockers.length ? ". Something stands in the way" : ""}</small></span>
      </button>
    </li>
  );
  const x = cur?.details, left = (x?.steps_remaining ?? []).flatMap((s) => s.text ? [s.text] : []);

  return (
    <Page art="next" on="What next" title="What should I do next?" line="Three things worth doing, and three more if none of those is it. Each one says how sure we are and what stands in the way.">
      {!d ? <Gate q={q} what="Advice built from your own account: what is worth doing now, how sure we are, and what stands in the way." /> : <>
        <Notice />
        <div className="gw__g" aria-busy={!!flipping}>
          {goals.length > 0 && (
            <section className="pl" aria-labelledby="tyr-goal">
              <div className="pl__h"><h2 id="tyr-goal">Working towards</h2><p>{inUse ? `${pins.length > 1 ? `The advice follows the one you picked last: ${inUse.title}. ` : ""}Tonight's plan follows this goal too.` : "Pick one and the advice, and tonight's plan, follow it."}</p></div>
              <ul className="chs chs--g">{goals.map((o) => <li key={o.slug}><button type="button" title={o.summary ?? undefined} disabled={!!flipping} aria-pressed={pinned(o.slug)} onClick={() => void choose(o.slug)}>{o.title}</button></li>)}</ul>
            </section>
          )}
          {quests.length === 0 || !cur ? <section className="pl"><h2>Nothing is outstanding on this account</h2><p>The advice comes back with the next read, when something changes.</p></section> : <>
            <section className="pl c5" aria-labelledby="nx-1">
              <h2 id="nx-1">Do these first</h2>
              <ol className="qs">{first.map((s, i) => row(s, i))}</ol>
              {quests.length > first.length && <><h3>Or instead</h3><ol className="qs">{quests.slice(first.length).map((s, i) => row(s, i + first.length))}</ol></>}
              <ul className="gw__keys trk__h"><li><Key k="↑" pad={pad} g="LS" /><Key k="↓" pad={pad} g="LS" />Move</li><li><button type="button" className="trk__so" aria-pressed={on} onClick={flip}>Sound {on ? "on" : "off"}</button></li></ul>
            </section>
            <article ref={card} className="pl c7 qd" key={cur.subject} aria-live="polite">
              <div className="qd__a"><img src={x?.background ?? `/gw2/${ART[cur.domain] ?? "dashboard"}.webp`} alt="" /><small className="tyr__cr">Art © ArenaNet</small></div>
              <h2>{cur.title}</h2>
              <dl><div><dt>How sure</dt><dd>{CONFIDENCE[cur.confidence]}</dd></div>{cur.effort && <div><dt>Effort</dt><dd>{EFFORT[cur.effort]}</dd></div>}{cur.minutes_low != null && <div><dt>Our estimate</dt><dd>{cur.minutes_low}–{cur.minutes_high} min</dd></div>}</dl>
              <p>{cur.body}</p>
              {x?.progress && <div className="brl"><span>{nf(x.progress.current)} of {nf(x.progress.target)}{x.progress.unit ? ` ${x.progress.unit}` : ""}</span><Bar a={x.progress.current} b={x.progress.target} /></div>}
              {left.length > 0 && <><h3>Still to do, in the game&apos;s own words</h3><ul className="todo">{left.map((t) => <li key={t}>{t}</li>)}</ul></>}
              {cur.blockers.map((b) => <p key={b} className="tyr__blk">{b}</p>)}
              {(x?.rewards?.length ?? 0) > 0 && <ul className="tyr__rw">{x!.rewards!.flatMap((r, i) => REWARD[r.kind] ? [<li key={i}>{REWARD[r.kind].one(r)}</li>] : [])}</ul>}
              {(x?.action || x?.wiki) && <p className="tyr__lk">{x?.action && <a href={x.action.href}>{x.action.label}</a>}{x?.wiki && <a href={x.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}</p>}
            </article>
          </>}
          {d.open_questions.length > 0 && (
            <section className="pl" aria-labelledby="tyr-ask">
              <div className="pl__h"><h2 id="tyr-ask">Tell us, and we will stop guessing</h2><p>The game does not report these, so only you can.</p></div>
              <ul className="ls ls--n ask">{d.open_questions.map((o) => <Ask key={o.subject} o={o} />)}</ul>
            </section>
          )}
        </div>
      </>}
    </Page>
  );
}
