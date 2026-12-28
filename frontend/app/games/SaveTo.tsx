"use client";
import { useRef, useState } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { refresh, say, send, useApi, why } from "@/lib/client";
import { Join, Pop, type Seed } from "./Shelf";

type List = { id: number; name: string; items_count?: number; item_limit?: number | null };

/* Save to a list: the member's own lists, asked for once the menu opens, or a new one that starts with this game */
function Lists({ g }: { g: Seed }) {
  const { data, error, reload } = useApi<{ data?: List[] }>("/game-lists/mine"), lists = data?.data;
  const [busy, setBusy] = useState<number | "new" | null>(null), [into, setInto] = useState<Set<number>>(new Set());
  const put = async (l: List | null) => {
    setBusy(l?.id ?? "new");
    try {
      /* a list made here is a draft until its author opens it and publishes it */
      const to: List = l ?? (await send("/game-lists", { method: "POST", body: { name: `Games like ${g.name}`.slice(0, 80), list_type: "custom", is_draft: true } })).data;
      if (!l) void refresh("/game-lists/");
      await send(`/game-lists/${to.id}/items`, { method: "POST", body: { slug: g.slug } });
      setInto((s) => new Set(s).add(to.id));
      say(l ? `${g.name} is on ${to.name}.` : `Started “${to.name}”, a draft with this game in it.`);
      void refresh("/game-lists/");
    } catch (e) { say(why(e), "bad"); } finally { setBusy(null); }
  };
  return (
    <>
      {error ? <button type="button" onClick={() => void reload()}>Your lists did not load. Try again</button>
        : !lists ? <p className="shm__p" role="status">Loading</p>
        : lists.length === 0 ? <p className="shm__p">No lists yet. Start one with this game in it.</p>
        : <div className="shm__l">{lists.map((l) => { const on = into.has(l.id); return <button key={l.id} type="button" disabled={busy !== null || on} onClick={() => put(l)}><span>{l.name}</span><small>{on ? "Added" : busy === l.id ? "Adding" : `${l.items_count ?? 0}${l.item_limit ? ` of ${l.item_limit}` : ""}`}</small></button>; })}</div>}
      <button className="shm__x" type="button" disabled={busy !== null} onClick={() => put(null)}>{busy === "new" ? "Starting a list" : "New list with this game"}</button>
    </>
  );
}

export function SaveTo({ g }: { g: Seed }) {
  const { user } = useSession(), [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), was = useRef(false);
  return (
    <>
      <button ref={btn} className="track" type="button" aria-haspopup="dialog" aria-expanded={open} onPointerDown={() => { was.current = open; }} onClick={() => { if (was.current) { was.current = false; return; } setOpen(true); }}><Icon n="plus" /><span>Save to a list</span></button>
      {open && <Pop from={btn} label={`Save ${g.name} to a list`} onShut={() => setOpen(false)}>{user === "guest" ? <Join title={`Save ${g.name} to a list`} text="Lists are yours to order, rank and share. They take a free account." /> : <Lists g={g} />}</Pop>}
    </>
  );
}