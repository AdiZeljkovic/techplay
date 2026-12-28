"use client";
import { useState } from "react";
import type { Member } from "@/lib/studios";

/* A studio's family, beside "About" on its page. It stands in the page's side card (.gysd in gamepage.css): a card with no
   colour of its own, and under what it holds a darker bar set into it. The user's word on 2026-12-24: the tree and its lines
   were too much, and it should be a card, only not in colour ("Treba kartica, samo ne u boji").
   So the family is plain rows under what each group is to this studio: its owner, the studios it owns, its sisters. A few
   of each show; the bar is one key that opens all of them in place.
   The record is the same as before (lib/studios.ts: parent, subs, sisters). */
const STATE: Record<string, string> = { defunct: "Closed", merged: "Merged", renamed: "Renamed" };

function Kin({ m }: { m: Member }) {
  /* what became of a studio that no longer stands is said after its year, in white; such a studio has a year, not a "since" */
  const state = STATE[m.status];
  const meta = [m.country, m.founded && (state ? m.founded : `Since ${m.founded}`)].filter(Boolean).join(" \u00B7 ");
  return (
    <a className="fam__m" href={`/studios/${m.slug}`}>
      <span className="stp">{m.logo ? <img src={m.logo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <b aria-hidden="true">{m.name.slice(0, 2)}</b>}</span>
      <span className="fam__x"><b>{m.name}</b>{(meta || state) && <small>{meta}{state && <>{meta && " \u00B7 "}<i>{state}</i></>}</small>}</span>
    </a>
  );
}

export function Family({ name, parent, sisters, subs }: { name: string; parent: Member | null; sisters: Member[]; subs: Member[] }) {
  const [open, setOpen] = useState(false);
  const lists = ([[`Owned by ${name}`, subs], ["Sister studios", sisters]] as [string, Member[]][]).filter(([, l]) => l.length > 0);
  /* five of a group show, three of each when the studio both owns studios and has sisters */
  const cap = lists.length > 1 ? 3 : 5;
  const total = (parent ? 1 : 0) + subs.length + sisters.length;
  const hidden = lists.some(([, l]) => l.length > cap);
  return (
    <>
      <div className="gysd__in">
        <h2 id="stf-f">Family</h2>
        {parent && <div className="fam__g"><h3>Part of</h3><ul><li><Kin m={parent} /></li></ul></div>}
        {lists.map(([title, l]) => (
          <div className="fam__g" key={title}>
            <h3>{title}</h3>
            <ul>{(open ? l : l.slice(0, cap)).map((m) => <li key={m.slug}><Kin m={m} /></li>)}</ul>
          </div>
        ))}
      </div>
      {hidden && <button type="button" className="gysd__bar fam__all" aria-expanded={open} onClick={() => setOpen(!open)}><span>{open ? "Show fewer" : `All ${total} studios`}</span><i aria-hidden="true" /></button>}
    </>
  );
}
