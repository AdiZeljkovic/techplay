"use client";
import { useAccount, useGw2 } from "./Account";
import { CONFIDENCE } from "./advisor";
import { nf } from "./hero";
import type { Confidence } from "./types";

type Block = { label: string; note?: string | null } & (
  | { kind: "figure"; value: number; target: number | null }
  | { kind: "checklist"; done: number; total: number; items: { label: string; done: boolean; note: string | null }[] }
  | { kind: "rows"; rows: { label: string; value: number; of: number; spent: number; affordable: number }[] }
  | { kind: "recommendations"; items: { title: string; body: string; confidence: string }[] }
  | { kind: "collection"; complete: number; total: number; items: { id: number; name: string; requirement: string | null; done: boolean; current: number | null; max: number | null; steps_remaining: { index: number; text: string | null }[] }[] }
);
const Bar = ({ a, b }: { a: number; b: number }) => <i><u style={{ width: `${Math.min(100, a / Math.max(1, b) * 100)}%` }} /></i>;

/* The part of a guide that is about the reader. The guide is complete without it, so while there is nothing to say this draws nothing. */
export function Personal({ of }: { of: string }) {
  /* The subject is stored with a slash in some rows and the endpoint reads a colon */
  const { state } = useAccount(), b = useGw2<Block>(`/gw2/personalise/${of.replace("/", ":")}`).data;
  if (state === "guest" || state === "none") return <section className="tyr__sec tyr__mine"><h2>Your own figures</h2><p>Connect a Guild Wars 2 account and this page shows your own figures instead.</p><p className="tyr__lk"><a href="/gw2">Connect an account</a></p></section>;
  if (!b) return null;
  return (
    <section className="tyr__sec tyr__mine" aria-label="From your own account">
      <h2>{b.label}</h2>
      {b.kind === "figure" && <div className="tyr__bar2"><span>{nf(b.value)}{b.target !== null ? ` of ${nf(b.target)}` : ""}</span>{b.target !== null && <Bar a={b.value} b={b.target} />}</div>}
      {b.kind === "checklist" && <><div className="tyr__bar2"><span>{b.done} of {b.total}</span><Bar a={b.done} b={b.total} /></div>{b.items.length > 0 && <ul className="tyr__ex">{b.items.map((i) => <li key={i.label}><b>{i.label}</b><small>{[i.done ? "Done" : null, i.note].filter(Boolean).join(". ") || "Still to do"}</small></li>)}</ul>}</>}
      {b.kind === "rows" && <ul className="tyr__pr">{b.rows.map((r) => <li key={r.label}><span>{r.label}{r.value > 0 && <small>{r.value} free</small>}</span><b>{r.spent} / {r.of}</b><Bar a={r.spent} b={r.of} /></li>)}</ul>}
      {b.kind === "recommendations" && <ul className="tyr__ex">{b.items.map((i) => <li key={i.title}><b>{i.title}</b><small>{i.body} {CONFIDENCE[i.confidence as Confidence] ?? ""}</small></li>)}</ul>}
      {b.kind === "collection" && <><div className="tyr__bar2"><span>{b.complete} of {b.total}</span><Bar a={b.complete} b={b.total} /></div><ol className="tyr__ex">{b.items.map((i) => <li key={i.id}><b>{i.name}</b><small>{i.done ? "Done" : i.current === null ? "Not started" : `${i.current} of ${i.max}`}</small>{!i.done && i.steps_remaining.some((s) => s.text) && <ul className="tyr__left">{i.steps_remaining.flatMap((s) => s.text ? [<li key={s.index}>{s.text}</li>] : [])}</ul>}</li>)}</ol></>}
      {b.note && <p className="tyr__fine">{b.note}</p>}
      <p className="tyr__fine">From your own account.</p>
    </section>
  );
}