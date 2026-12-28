"use client";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui";
import type { Folk } from "./cast";
import { Glyph, Pic } from "./bits";

/* What production's Social Hub kept beside the messages: the friend requests waiting for an answer, the friends with
   what they are doing (a press opens the chat), the people you may know, and the members you blocked. */
export function Friends({ folk, setFolk, open, say }: { folk: Folk; setFolk: (f: (p: Folk) => Folk) => void; open: (name: string) => void; say: (t: string) => void }) {
  const body = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  /* the row that was pressed is gone afterwards, so the list takes the focus */
  const after = (t: string) => { say(t); requestAnimationFrame(() => body.current?.focus({ preventScroll: true })); };
  const accept = (name: string) => { setFolk((p) => { const a = p.asks.find((x) => x.name === name); return a ? { ...p, asks: p.asks.filter((x) => x.name !== name), friends: [...p.friends, { name: a.name, pic: a.pic, online: false }] } : p; }); after("Friend added."); };
  const decline = (name: string) => { setFolk((p) => ({ ...p, asks: p.asks.filter((x) => x.name !== name) })); after("Request declined."); };
  const add = (name: string) => { setFolk((p) => ({ ...p, sent: [...p.sent, name] })); say("Request sent."); };
  const unblock = (name: string) => { setFolk((p) => ({ ...p, blocked: p.blocked.filter((x) => x.name !== name) })); after(`${name} unblocked.`); };
  const rank = (f: Folk["friends"][number]) => (f.game ? 0 : f.online ? 1 : 2);
  const friends = [...folk.friends].sort((a, b) => rank(a) - rank(b));

  return (
    <div className="cq__body" ref={body} tabIndex={-1}>
      {folk.asks.length > 0 && (
        <section aria-labelledby="cq-h-asks">
          <h3 id="cq-h-asks">Requests</h3>
          <ul className="cq__ppl">{folk.asks.map((a) => (
            <li key={a.name}>
              <Pic src={a.pic} name={a.name} s={44} /><span className="cq__pt"><b>{a.name}</b><small>Asked {a.ago}</small></span>
              <button type="button" className="cq__yes" onClick={() => accept(a.name)}>Accept<span className="sr"> {a.name}</span></button>
              <button type="button" className="cq__k" aria-label={`Decline ${a.name}`} onClick={() => decline(a.name)}><Icon n="x" /></button>
            </li>
          ))}</ul>
        </section>
      )}
      <section aria-labelledby="cq-h-fr">
        <h3 id="cq-h-fr">Friends</h3>
        {friends.length === 0 ? <p className="cq__none">No friends yet. Add people from their profile and they show up here.</p> : (
          <ul className="cq__ppl">{friends.map((f) => (
            <li key={f.name}><button type="button" className="cq__pb" onClick={() => open(f.name)}>
              <Pic src={f.pic} name={f.name} s={44} dot={f.online} />
              <span className="cq__pt"><b>{f.name}</b><small className={f.game || f.online ? "is-on" : undefined}>{f.game ? `Playing ${f.game}` : f.online ? "Online" : "Offline"}</small></span>
              <span className="sr">Open the chat</span><span className="cq__k" aria-hidden="true"><Glyph n="talk" /></span>
            </button></li>
          ))}</ul>
        )}
      </section>
      <section aria-labelledby="cq-h-may">
        <h3 id="cq-h-may">People you may know</h3>
        {folk.maybe.length === 0 ? <p className="cq__none">Suggestions appear once your friends have friends you don&apos;t.</p> : (
          <ul className="cq__ppl">{folk.maybe.map((s) => { const sent = folk.sent.includes(s.name); return (
            <li key={s.name}>
              <Pic src={s.pic} name={s.name} s={44} /><span className="cq__pt"><b>{s.name}</b><small>{s.mutual} mutual friend{s.mutual === 1 ? "" : "s"}</small></span>
              <button type="button" className="btn cq__sm" disabled={sent} onClick={() => add(s.name)}>{sent ? "Request sent" : "Add friend"}<span className="sr"> {s.name}</span></button>
            </li>
          ); })}</ul>
        )}
      </section>
      <section>
        <button type="button" className="cq__fold" aria-expanded={shown} aria-controls="cq-gone" onClick={() => setShown(!shown)}>Blocked<i aria-hidden="true" /></button>
        <div id="cq-gone" hidden={!shown}>
          {folk.blocked.length === 0 ? <p className="cq__none">Nobody blocked.</p> : (
            <ul className="cq__ppl">{folk.blocked.map((b) => (
              <li key={b.name}>
                <Pic src={b.pic} name={b.name} s={44} /><span className="cq__pt"><b>{b.name}</b><small>Cannot message you</small></span>
                <button type="button" className="btn cq__sm" onClick={() => unblock(b.name)}>Unblock<span className="sr"> {b.name}</span></button>
              </li>
            ))}</ul>
          )}
        </div>
      </section>
      <p className="cq__fine">Friends and chats are private, so these people are made up.</p>
    </div>
  );
}
