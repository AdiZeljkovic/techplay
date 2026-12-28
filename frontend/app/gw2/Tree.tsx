"use client";
import { useState } from "react";
import { RARITY } from "./rarity";

export type Node = { item_id: number | null; currency_id: number | null; name: string; rarity: string | null; icon: string | null; needed: number; craftable: boolean; forge: unknown; disciplines?: string[] | null; children?: Node[] };

/* A recipe opens the way the game's crafting panel does: one level at a time, as deep as you want to go */
function Branch({ n, depth }: { n: Node; depth: number }) {
  const kids = n.children ?? [], [open, setOpen] = useState(depth < 2);
  const body = <>{n.icon && <img src={n.icon} alt="" width={36} height={36} loading="lazy" />}<span style={{ color: RARITY[n.rarity ?? ""] ?? "#fff" }}>{n.name}</span><b>{n.needed.toLocaleString("en-GB")}</b></>;
  return (
    <li>
      {kids.length ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><i aria-hidden="true">{open ? "−" : "+"}</i>{body}</button> : <div><i aria-hidden="true" />{body}</div>}
      {open && kids.length > 0 && <ul>{kids.map((k, i) => <Branch key={`${k.item_id}-${k.currency_id}-${i}`} n={k} depth={depth + 1} />)}</ul>}
    </li>
  );
}

export const Tree = ({ root }: { root: Node }) => <ul className="tyr__tree"><Branch n={root} depth={0} /></ul>;
