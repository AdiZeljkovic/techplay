"use client";
import { useState } from "react";
import { coin, nf } from "./hero";
import { RARITY } from "./rarity";
import type { PlanNode } from "./types";

/* A recipe opens the way the game's crafting panel does: one level at a time, as deep as you want to go */
function Branch({ n, depth }: { n: PlanNode; depth: number }) {
  const kids = n.children ?? [], [open, setOpen] = useState(depth < 2);
  const body = <>{n.icon && <img src={n.icon} alt="" width={32} height={32} loading="lazy" />}<span style={{ color: RARITY[n.rarity ?? ""] ?? "var(--x-ink)" }}>{n.name ?? `Item ${n.item_id}`}</span><b>{n.currency_id === 1 ? coin(n.needed) : nf(n.needed)}</b></>;
  return (
    <li>
      {kids.length ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><i aria-hidden="true">{open ? "−" : "+"}</i>{body}</button> : <div><i aria-hidden="true" />{body}</div>}
      {open && kids.length > 0 && <ul>{kids.map((k, i) => <Branch key={`${k.item_id}-${k.currency_id}-${i}`} n={k} depth={depth + 1} />)}</ul>}
    </li>
  );
}

export const Tree = ({ root }: { root: PlanNode }) => <ul className="tree"><Branch n={root} depth={0} /></ul>;