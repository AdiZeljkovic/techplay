"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";
import { Icon } from "@/components/ui";
import { CAST, EMOJI, type Conv, type Friend, type Line } from "./cast";
import { Disc, Glyph, More, Pic, Stack } from "./bits";

export const LIMIT = 2000;
const clock = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
let NEXT = 5000;

/* One chat, as production's Social Hub has it: who it is with and what they are doing, the messages by day and by turn,
   pictures, reactions, deleting your own message, the earlier messages, and the field with a picture to attach.
   Nothing typed is sent; a picture you attach is only shown here. */
export function Thread({ c, friend, blocked, pics, edit, back, close, leave, block, unblock }: {
  c: Conv; friend?: Friend; blocked: boolean; pics: Record<string, string | null | undefined>;
  edit: (f: (c: Conv) => Conv) => void; back: () => void; close: () => void; leave: () => void; block: () => void; unblock: () => void;
}) {
  const feed = useRef<HTMLOListElement>(null), field = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null), first = useRef<HTMLButtonElement>(null);
  /* keep: where the reader was when earlier messages came in. stick: the reader is at the end, so new lines stay in view */
  const keep = useRef<number | null>(null), stick = useRef(true);
  const [text, setText] = useState(""), [react, setReact] = useState<number | null>(null), [shot, setShot] = useState<string | null>(null);
  const group = c.kind === "group", lines = c.msgs;
  const profile = !group && !CAST.has(c.name) ? `/profile/${encodeURIComponent(c.name)}` : null;

  const pin = () => { const b = feed.current; if (b) b.scrollTop = b.scrollHeight; };
  useEffect(() => {
    setReact(null); setText(""); setShot(null); stick.current = true;
    if (field.current && matchMedia("(pointer: fine)").matches) field.current.focus({ preventScroll: true }); else first.current?.focus({ preventScroll: true });
  }, [c.id]);
  useLayoutEffect(() => {
    const b = feed.current; if (!b) return;
    if (keep.current !== null) { b.scrollTop = b.scrollHeight - keep.current; keep.current = null; } else if (stick.current) pin();
  }, [c.id, lines.length]);
  useEffect(() => { const t = field.current; if (!t) return; t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight, 140)}px`; }, [text]);

  const send = () => {
    const t = text.trim(); if (!t && !shot) return;
    stick.current = true;
    edit((x) => ({ ...x, msgs: [...x.msgs, { id: NEXT++, by: null, text: t ? t.slice(0, LIMIT) : undefined, pic: shot ?? undefined, at: clock(), day: "Today", react: {} }] }));
    setText(""); setShot(null);
  };
  const toggle = (mid: number, e: string) => edit((x) => ({ ...x, msgs: x.msgs.map((m) => { if (m.id !== mid) return m; const r = { ...m.react }, was = r[e]; if (was?.me) { if (was.n <= 1) delete r[e]; else r[e] = { n: was.n - 1, me: false }; } else r[e] = { n: (was?.n ?? 0) + 1, me: true }; return { ...m, react: r }; }) }));
  const drop = (mid: number) => edit((x) => ({ ...x, msgs: x.msgs.filter((m) => m.id !== mid) }));
  const earlier = () => { const b = feed.current; if (b) { keep.current = b.scrollHeight - b.scrollTop; b.focus({ preventScroll: true }); } edit((x) => ({ ...x, msgs: [...(x.older ?? []), ...x.msgs], older: undefined })); };
  const pick = (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f && f.type.startsWith("image/")) setShot(URL.createObjectURL(f)); e.target.value = ""; field.current?.focus({ preventScroll: true }); };

  const state = group ? `${c.who.join(", ")} and you` : blocked ? "Blocked" : friend?.game ? `Playing ${friend.game}` : friend?.online ? "Online" : friend ? "Offline" : "Member";

  return (
    <>
      <header className="cq__top is-chat">
        <button ref={first} className="cq__k" type="button" aria-label="All chats" onClick={back}><Icon n="left" /></button>
        {group ? <Stack who={c.who} pics={pics} s={44} /> : <Pic src={pics[c.name]} name={c.name} s={44} dot={friend && !blocked ? friend.online : null} />}
        <div className="cq__who">
          <h2>{profile ? <a href={profile}>{c.name}</a> : c.name}</h2>
          <p className={!group && !blocked && (friend?.game || friend?.online) ? "is-on" : undefined}>{!group && !blocked && friend?.game && friend.slug ? <a href={`/games/${friend.slug}`}>{state}</a> : state}</p>
        </div>
        <More label={group ? `More about ${c.name}` : `More about the chat with ${c.name}`}>{(off) => group
          ? <button type="button" role="menuitem" onClick={() => { off(); leave(); }}>Leave group</button>
          : <>
            {profile && <a role="menuitem" href={profile}>View profile</a>}
            {blocked ? <button type="button" role="menuitem" onClick={() => { off(); unblock(); }}>Unblock {c.name}</button> : <button type="button" role="menuitem" onClick={() => { off(); block(); }}>Block {c.name}</button>}
          </>}
        </More>
        <button className="cq__k" type="button" aria-label="Close" onClick={close}><Icon n="x" /></button>
      </header>

      <ol className="cq__feed" ref={feed} tabIndex={-1} aria-label={`Messages with ${c.name}`} onScroll={() => { const b = feed.current!; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 120; }}>
        {c.older && <li className="cq__old"><button type="button" className="btn" onClick={earlier}>Earlier messages</button></li>}
        {lines.length === 0 && (
          <li className="cq__hi">
            {group ? <Stack who={c.who} pics={pics} s={72} /> : <Pic src={pics[c.name]} name={c.name} s={72} />}
            <b>{group ? `${c.name} is ready` : `Start a chat with ${c.name}`}</b>
            <span>{group ? "Everyone in it sees what you write." : friend ? "Only the two of you see this." : "You can message any member who has not blocked you. Only the two of you see this."}</span>
          </li>
        )}
        {lines.map((m: Line, i) => {
          const prev = lines[i - 1], day = !prev || prev.day !== m.day, turn = !day && prev?.by === m.by, mine = m.by === null;
          return (
            <li key={m.id} className={`cq__m${mine ? " is-me" : ""}${turn ? " is-turn" : ""}`}>
              {day && <p className="cq__day">{m.day}</p>}
              <div className="cq__mr">
                {!mine && (turn ? <span className="cq__gut" aria-hidden="true" /> : <Pic src={pics[m.by!]} name={m.by!} s={32} />)}
                <div className="cq__mb">
                  {!turn && <p className="cq__mh">{mine ? <span className="sr">You</span> : group ? <b>{m.by}</b> : <span className="sr">{m.by}</span>}<time>{m.at}</time></p>}
                  {m.pic && <span className="cq__ph"><img src={m.pic} alt={mine ? "A picture you sent" : `A picture from ${m.by}`} onLoad={() => { if (stick.current) pin(); }} /></span>}
                  {m.text && <p className="cq__tx">{m.text}</p>}
                  {Object.keys(m.react).length > 0 && <p className="cq__rx">{Object.entries(m.react).map(([e, r]) => <button key={e} type="button" aria-pressed={r.me} aria-label={`${e} ${r.n}${r.me ? ", yours" : ""}`} onClick={() => toggle(m.id, e)}>{e}<i>{r.n}</i></button>)}</p>}
                </div>
                <span className={`cq__tools${react === m.id ? " is-open" : ""}`} data-popbox="">
                  <button type="button" data-pop="" aria-label="React" aria-expanded={react === m.id} onClick={() => setReact(react === m.id ? null : m.id)}><Glyph n="smile" /></button>
                  {mine && <button type="button" aria-label="Delete this message" onClick={() => drop(m.id)}><Icon n="trash" /></button>}
                  {react === m.id && <span className="cq__rp">{EMOJI.map((e) => <button key={e} type="button" onClick={() => { toggle(m.id, e); setReact(null); }}>{e}</button>)}</span>}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {blocked ? (
        <div className="cq__send is-off"><p>You blocked {c.name}. They cannot message you.</p><button type="button" className="btn" onClick={unblock}>Unblock</button></div>
      ) : (
        <form className="cq__send" onSubmit={(e) => { e.preventDefault(); send(); }}>
          {shot && <p className="cq__shot"><img src={shot} alt="The picture you are about to send" /><button type="button" aria-label="Remove the picture" onClick={() => setShot(null)}><Icon n="x" /></button></p>}
          <div className="cq__row">
            <input ref={file} className="sr" type="file" accept="image/*" tabIndex={-1} aria-hidden="true" onChange={pick} />
            <button type="button" className="cq__k" aria-label="Attach a picture" onClick={() => file.current?.click()}><Glyph n="img" /></button>
            <textarea ref={field} value={text} maxLength={LIMIT} rows={1} placeholder={`Message ${c.name}`} aria-label={`Message ${c.name}`} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <button type="submit" className="cq__go" disabled={!text.trim() && !shot} aria-label="Send"><Disc /></button>
          </div>
          <small className="cq__hint">{text.length > 1800 ? `${LIMIT - text.length} left` : "Sample chat. Nothing you type is sent."}</small>
        </form>
      )}
    </>
  );
}
