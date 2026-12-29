"use client";
import { useAccount, useGw2 } from "./Account";
import { CONFIDENCE } from "./advisor";
import { Bar } from "./Bits";
import { nf } from "./hero";
import type { Confidence, GuideLink } from "./types";

type Block = { label: string; note?: string | null } & (
  | { kind: "figure"; value: number; target: number | null }
  | { kind: "checklist"; done: number; total: number; items: { label: string; done: boolean; note: string | null }[] }
  | { kind: "rows"; rows: { label: string; value: number; of: number; spent: number; affordable: number }[] }
  | { kind: "recommendations"; items: { title: string; body: string; confidence: string }[] }
  | { kind: "collection"; complete: number; total: number; items: GuideLink[] }
);

/* The subject is stored with a slash in some rows and the endpoint reads a colon */
const usePersonal = (of: string | null) => useGw2<Block>(of && `/gw2/personalise/${of.replace("/", ":")}`, { keep: true }).data;

/* The achievements a guide walks through, in order: the whole list for anybody, ticked off for a connected account */
export function Chain({ of, items }: { of: string | null; items: GuideLink[] }) {
  const b = usePersonal(of), mine = b?.kind === "collection", list = mine ? b.items : items, next = list.findIndex((i) => !i.done && i.steps_remaining.some((s) => s.text));
  return (
    <section className="pl" aria-labelledby="tyr-ch">
      <div className="pl__h"><h2 id="tyr-ch">Every step, in order</h2><p>{mine ? `${b.complete} of ${b.total} done` : `${list.length} ${list.length === 1 ? "achievement" : "achievements"}`}</p></div>
      {list.map((i, n) => {
        const steps = i.steps_remaining.flatMap((s) => s.text ? [s] : []);
        const row = <><b>{n + 1}. {i.name}</b>{i.requirement && <small>{i.requirement}</small>}</>;
        const fig = i.done ? <span className="is-ok">Done</span> : i.current !== null && i.max ? `${nf(i.current)} of ${nf(i.max)}` : steps.length ? `${steps.length} ${steps.length === 1 ? "step" : "steps"}` : "";
        return steps.length > 0 ? <details key={i.id} className="grp grp--n" open={n === next}><summary><div>{row}</div><em>{fig}</em></summary><ul className="todo todo--2">{steps.map((s) => <li key={s.index}>{s.text}</li>)}</ul></details>
          : <div key={i.id} className={`grp grp--n grp--f${i.done ? " is-done" : ""}`}><div>{row}</div><em>{fig}</em></div>;
      })}
      <p className="tyr__fine">The step wording is the game&apos;s own. Which achievements make up the chain, and their order, is ours: the game does not publish it.</p>
    </section>
  );
}

/* The part of a guide that is about the reader. The guide is complete without it, so while there is nothing to say this draws nothing. */
export function Personal({ of }: { of: string }) {
  const { state, setOpen } = useAccount(), b = usePersonal(of);
  if (state === "guest" || state === "none") return <section className="pl"><h2>Your own figures</h2><p>Connect a Guild Wars 2 account and this page shows where you stand.</p><p className="tyr__lk"><button type="button" onClick={() => setOpen(true)}>Connect an account</button></p></section>;
  if (!b) return null;
  return (
    <section className="pl" aria-label="From your own account">
      <h2>{b.label}</h2>
      {b.kind === "figure" && <div className="brl"><span>{nf(b.value)}{b.target !== null ? ` of ${nf(b.target)}` : ""}</span>{b.target !== null && <Bar a={b.value} b={b.target} />}</div>}
      {b.kind === "checklist" && <><div className="brl"><span>{b.done} of {b.total}</span><Bar a={b.done} b={b.total} /></div>{b.items.length > 0 && <ul className="ls ls--n">{b.items.map((i) => <li key={i.label}><div><b>{i.label}</b>{i.note && <small>{i.note}</small>}</div><em>{i.done ? <span className="is-ok">Done</span> : "To do"}</em></li>)}</ul>}</>}
      {b.kind === "rows" && <ul className="ls ls--n">{b.rows.map((r) => <li key={r.label}><div><b>{r.label}</b>{r.value > 0 && <small>{r.value} free</small>}</div><em>{r.spent} / {r.of}</em><Bar a={r.spent} b={r.of} /></li>)}</ul>}
      {b.kind === "recommendations" && <ul className="ls ls--n">{b.items.map((i) => <li key={i.title}><div><b>{i.title}</b><small>{i.body} {CONFIDENCE[i.confidence as Confidence] ?? ""}</small></div></li>)}</ul>}
      {b.kind === "collection" && <div className="brl"><span>{b.complete} of {b.total} done</span><Bar a={b.complete} b={b.total} /></div>}
      {b.note && b.kind !== "collection" && <p className="tyr__fine">{b.note}</p>}
      <p className="tyr__fine">From your own account.</p>
    </section>
  );
}