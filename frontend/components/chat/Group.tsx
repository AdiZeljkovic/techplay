"use client";
import { useState } from "react";
import { Icon } from "@/components/ui";
import type { Friend } from "./cast";
import { Disc, Glyph, Pic } from "./bits";

/* Making a group, in the panel itself: a name (80 characters, as on production) and the friends in it, up to 24. */
export function Group({ friends, make, back, close }: { friends: Friend[]; make: (name: string, who: string[]) => void; back: () => void; close: () => void }) {
  const [name, setName] = useState(""), [picked, setPicked] = useState<string[]>([]);
  const ok = name.trim().length > 0 && picked.length > 0;
  return (
    <>
      <header className="cq__top is-chat">
        <button className="cq__k" type="button" aria-label="All chats" onClick={back}><Icon n="left" /></button>
        <div className="cq__who"><h2>New group</h2></div>
        <button className="cq__k" type="button" aria-label="Close" onClick={close}><Icon n="x" /></button>
      </header>
      <form id="cq-new" className="cq__body cq__form" onSubmit={(e) => { e.preventDefault(); if (ok) make(name.trim().slice(0, 80), picked); }}>
        <label className="cq__fld"><span>Group name</span><input data-first="" value={name} maxLength={80} placeholder="Group name" autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
        <div className="cq__set" role="group" aria-labelledby="cq-h-add">
          <h3 id="cq-h-add">Add friends<small>Up to 24</small></h3>
          {friends.length === 0 ? <p className="cq__none">Add some friends first. A group is made of them.</p> : friends.map((f) => (
            <label key={f.name} className="cq__ck">
              <input className="sr" type="checkbox" checked={picked.includes(f.name)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, f.name] : p.filter((x) => x !== f.name)).slice(0, 24))} />
              <Pic src={f.pic} name={f.name} s={44} dot={f.online} /><span>{f.name}</span><i aria-hidden="true"><Glyph n="tick" /></i>
            </label>
          ))}
        </div>
      </form>
      <div className="cq__foot"><button type="submit" form="cq-new" className="pill" disabled={!ok}>Create group<Disc /></button><button type="button" className="lnk" onClick={back}>Cancel</button></div>
    </>
  );
}
