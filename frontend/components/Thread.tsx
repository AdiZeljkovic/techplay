"use client";
import "../app/_shared/thread.css";
import { useState } from "react";
import { SITE } from "@/lib/api";

/* One way to talk under anything a person made: an article, a list, a review, a profile.
   It wears the article's comment look (.cm, .cp, .aj), so a reply reads the same wherever it is.
   Prototype: nothing is posted or reported. Production sends these to the comments API of each kind. */
export type Note = { id: number | string; who: string; username?: string; avatar?: string | null; rank?: string; when: string; text: string; spoiler?: boolean; score?: number; replies?: Note[] };

type Props = {
  id: string;                 // heading id, unique on the page
  title?: string;
  items: Note[];
  from: string;               // where a guest came from, for the join links
  flat?: boolean;             // no replies to replies (lists in production)
  off?: string;               // the author turned comments off: why, in their words
  empty?: string;
  me?: { name: string; avatar?: string | null };
};

/* Up and down, as CommentController::vote: the score is what other members think of a comment, and it is what reputation is built from */
const Up = ({ down }: { down?: boolean }) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={down ? "M3 6l5 5 5-5" : "M3 10l5-5 5 5"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
function Vote({ n, from }: { n: Note; from: string }) {
  const [v, setV] = useState<"up" | "down" | null>(null), s = (n.score ?? 0) + (v === "up" ? 1 : v === "down" ? -1 : 0);
  const b = (k: "up" | "down") => <button type="button" className={`cth__vb is-${k}`} aria-pressed={v === k} aria-label={k === "up" ? `Vote up ${n.who}` : `Vote down ${n.who}`} onClick={() => setV(v === k ? null : k)}><Up down={k === "down"} /></button>;
  const g = (k: "up" | "down") => <a className={`cth__vb is-${k}`} href={`${SITE}/login?from=${from}`} aria-label="Sign in to vote"><Up down={k === "down"} /></a>;
  return (<>
    <span className={`cth__v for-member${v ? ` is-${v}` : ""}`}>{b("up")}<b aria-label={`Score ${s}`}>{s}</b>{b("down")}</span>
    <span className="cth__v for-guest">{g("up")}<b aria-label={`Score ${s}`}>{s}</b>{g("down")}</span>
  </>);
}

const Face = ({ n }: { n: Note }) => n.avatar ? <img src={n.avatar} alt="" width={32} height={32} loading="lazy" referrerPolicy="no-referrer" /> : <i aria-hidden="true">{n.who.slice(0, 1)}</i>;

function Box({ id, label, place, onPost, small }: { id: string; label: string; place: string; onPost: (t: string, s: boolean) => void; small?: boolean }) {
  const [t, setT] = useState(""), [s, setS] = useState(false);
  return (
    <form className={`cp cth__cp${small ? " cth__cp--r" : ""}`} onSubmit={(e) => { e.preventDefault(); if (t.trim()) { onPost(t.trim(), s); setT(""); setS(false); } }}>
      <label className="sr" htmlFor={id}>{label}</label>
      <textarea id={id} rows={small ? 2 : 3} maxLength={1000} placeholder={place} value={t} onChange={(e) => setT(e.target.value)} autoFocus={small} />
      <div className="cth__row">
        <label className="cth__sp"><input type="checkbox" checked={s} onChange={(e) => setS(e.target.checked)} />Contains spoilers</label>
        <button className="cmd" type="submit" disabled={!t.trim()}>{small ? "Reply" : "Post"}</button>
      </div>
    </form>
  );
}

function Item({ n, flat, me, from, depth = 0 }: { n: Note; flat?: boolean; me: Props["me"]; from: string; depth?: number }) {
  const [shown, setShown] = useState(!n.spoiler), [open, setOpen] = useState(false), [mine, setMine] = useState<Note[]>([]), [flag, setFlag] = useState(false);
  const kids = [...(n.replies ?? []), ...mine], who = n.username ? <a href={`/profile/${n.username}`}><b>{n.who}</b></a> : <b>{n.who}</b>;
  return (
    <li>
      <p className="cm__h"><Face n={n} />{who}{n.rank && <span>{n.rank}</span>}<span>{n.when}</span></p>
      {shown ? <p className="cm__t">{n.text}</p> : <button type="button" className="cth__hid" onClick={() => setShown(true)}><span>Spoiler</span>Show what {n.who} wrote</button>}
      <p className="cth__a">
        <Vote n={n} from={from} />
        {!flat && depth === 0 && <>
          <button type="button" className="cm__r for-member" aria-expanded={open} onClick={() => setOpen(!open)}>Reply</button>
          <a className="cm__r for-guest" href={`${SITE}/login?from=${from}`}>Reply</a>
        </>}
        <button type="button" className="cm__r cth__rp for-member" disabled={flag} onClick={() => setFlag(true)}>{flag ? "Reported, thank you" : "Report"}</button>
      </p>
      {open && <Box id={`r-${n.id}`} label={`Reply to ${n.who}`} place={`Reply to ${n.who}`} small onPost={(t, s) => { setMine([...mine, { id: `m${Date.now()}`, who: me?.name ?? "You", avatar: me?.avatar, when: "Just now", text: t, spoiler: s }]); setOpen(false); }} />}
      {kids.length > 0 && <ul>{kids.map((r) => <Item key={r.id} n={r} flat me={me} from={from} depth={depth + 1} />)}</ul>}
    </li>
  );
}

export function Thread({ id, title = "Comments", items, from, flat, off, empty = "Nothing here yet. Start it.", me }: Props) {
  const [mine, setMine] = useState<Note[]>([]);
  const all = [...mine, ...items], count = all.reduce((k, n) => k + 1 + (n.replies?.length ?? 0), 0);
  return (
    <section className="cm cth" aria-labelledby={id}>
      <h2 id={id}>{title}{count > 0 && <small>{count}</small>}</h2>
      {off ? <p className="cth__off">{off}</p> : <>
        <div className="for-member"><Box id={`${id}-t`} label="Write a comment" place="Add to the conversation" onPost={(t, s) => setMine([{ id: `m${Date.now()}`, who: me?.name ?? "You", avatar: me?.avatar, when: "Just now", text: t, spoiler: s }, ...mine])} /></div>
        <div className="aj for-guest">
          <div className="aj__t"><h3>Join the conversation</h3><p>A free account lets you reply, and keeps your whole library, from Steam, Xbox, PlayStation, GOG and Epic, in one place.</p></div>
          <div className="aj__a"><a className="pill" href={`${SITE}/register?from=${from}`}>Join TechPlay<span className="disc" aria-hidden="true" /></a><a className="lnk" href={`${SITE}/login?from=${from}`}>Sign in</a></div>
        </div>
      </>}
      {all.length > 0 ? <ul>{all.map((n) => <Item key={n.id} n={n} flat={flat} me={me} from={from} />)}</ul> : !off && <p className="cm__0">{empty}</p>}
    </section>
  );
}
