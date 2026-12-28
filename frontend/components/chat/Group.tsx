"use client";
import { useState } from "react";
import { Icon } from "@/components/ui";
import { useApi, why } from "@/lib/client";
import { nameOf, plain, type Conv, type Friend, type Page } from "./data";
import { Disc, Glyph, Pic } from "./bits";

/* Making a group, in the panel itself: a name (80 characters, as on production) and the friends in it, up to 24.
   With `to` it is the same list for a group that exists: the friends who are not in it yet. */
export function Group({ friends, to, make, back, close }: { friends?: Friend[]; to?: Conv | null; make: (name: string, ids: number[]) => Promise<void>; back: () => void; close: () => void }) {
  const [name, setName] = useState(""), [picked, setPicked] = useState<number[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const inside = useApi<{ data: Page }>(to ? `/conversations/${to.id}/messages` : null, { fresh: 30000 }).data?.data.members;
  const free = to ? (inside ? friends?.filter((f) => !inside.some((m) => m.id === f.id)) : undefined) : friends;
  const ok = (!!to || name.trim().length > 0) && picked.length > 0 && !busy;
  const go = async () => { setBusy(true); setErr(""); try { await make(name.trim().slice(0, 80), picked); } catch (e) { setErr(why(e)); setBusy(false); } };
  return (
    <>
      <header className="cq__top is-chat">
        <button className="cq__k" type="button" data-first={to ? "" : undefined} aria-label={to ? "Back to the group" : "All chats"} onClick={back}><Icon n="left" /></button>
        <div className="cq__who"><h2>{to ? plain(to.name) : "New group"}</h2></div>
        <button className="cq__k" type="button" aria-label="Close" onClick={close}><Icon n="x" /></button>
      </header>
      <form id="cq-new" className="cq__body cq__form" onSubmit={(e) => { e.preventDefault(); if (ok) void go(); }}>
        {!to && <label className="cq__fld"><span>Group name</span><input data-first="" value={name} maxLength={80} placeholder="Group name" autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>}
        <div className="cq__set" role="group" aria-labelledby="cq-h-add">
          <h3 id="cq-h-add">Add friends<small>Up to 24</small></h3>
          {!free ? <p className="cq__none" role="status">Loading your friends...</p> : free.length === 0 ? <p className="cq__none">{to && friends?.length ? "All your friends are in this group." : "Add some friends first. A group is made of them."}</p> : free.map((f) => (
            <label key={f.id} className="cq__ck">
              <input className="sr" type="checkbox" checked={picked.includes(f.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, f.id] : p.filter((x) => x !== f.id)).slice(0, 24))} />
              <Pic src={f.avatar_url} name={nameOf(f)} s={44} dot={f.online} /><span>{nameOf(f)}</span><i aria-hidden="true"><Glyph n="tick" /></i>
            </label>
          ))}
        </div>
        {err && <p className="cq__none" role="alert">{err}</p>}
      </form>
      <div className="cq__foot"><button type="submit" form="cq-new" className="pill" disabled={!ok}>{to ? "Add to group" : "Create group"}<Disc /></button><button type="button" className="lnk" onClick={back}>Cancel</button></div>
    </>
  );
}