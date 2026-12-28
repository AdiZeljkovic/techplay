"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";
import { Icon } from "@/components/ui";
import { refresh, send, useApi, why } from "@/lib/client";
import { asset } from "@/lib/profile";
import { clock, dayOf, nameOf, plain, type Conv, type Friend, type Msg, type Page } from "./data";
import { Disc, Glyph, More, Pic, Stack } from "./bits";

const LIMIT = 2000, HEAVY = 4 * 1024 * 1024, TURN = 5 * 60 * 1000;
/* A picture's address is signed anew in every answer. Drawn as it comes, each poll would load every picture again, so the first
   address is kept while it is good (the server signs for six hours) */
const shots = new Map<number, { url: string; at: number }>();
const shotOf = (m: Msg) => { if (!m.attachment_url) return null; const k = shots.get(m.id); if (k && Date.now() - k.at < 5 * 3600 * 1000) return k.url; const url = asset(m.attachment_url)!; shots.set(m.id, { url, at: Date.now() }); return url; };
const flip = (m: Msg, emoji: string): Msg => { const r = m.reactions.find((x) => x.emoji === emoji); return { ...m, reactions: !r ? [...m.reactions, { emoji, count: 1, mine: true }] : r.mine && r.count < 2 ? m.reactions.filter((x) => x !== r) : m.reactions.map((x) => (x === r ? { ...r, mine: !r.mine, count: r.count + (r.mine ? -1 : 1) } : x)) }; };

/* One chat, as production's Social Hub has it: who it is with and what they are doing, the messages by day and by turn,
   pictures, reactions, deleting your own message, the earlier messages, and the field with a picture to attach.
   The server answers with the last fifty messages; what was read before them, and what was just sent, is kept beside them here. */
export function Thread({ c, title, mine: uid, live, friend, blocked, say, back, close, add, leave, block, unblock }: {
  c: Conv; title: string; mine?: number; live: boolean; friend?: Friend; blocked: boolean; say: (t: string, bad?: boolean) => void;
  back: () => void; close: () => void; add: () => void; leave: () => void; block: () => void; unblock: () => Promise<unknown>;
}) {
  const feed = useRef<HTMLOListElement>(null), field = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null), first = useRef<HTMLButtonElement>(null);
  /* keep: where the reader was when earlier messages came in. stick: the reader is at the end, so new lines stay in view */
  const keep = useRef<number | null>(null), stick = useRef(true);
  const path = `/conversations/${c.id}/messages`;
  const { data, error, reload } = useApi<{ data: Page }>(path, { every: live ? 30000 : 8000, fresh: 0 }), page = data?.data;
  const [lines, setLines] = useState<Msg[]>(page?.messages ?? []), [more, setMore] = useState(false), [digging, setDigging] = useState(false);
  const [text, setText] = useState(""), [react, setReact] = useState<number | null>(null), [shot, setShot] = useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  /* dug: earlier messages were asked for, so whether there are more is no longer the last page's to say. sent and gone: what this
     reader wrote and deleted, for an answer that was already on its way and does not know it */
  const dug = useRef(false), sent = useRef(new Map<number, number>()), gone = useRef(new Set<number>());
  const group = c.type === "group", who = c.partner, others = page?.members.filter((m) => m.id !== uid) ?? c.members;
  const profile = who ? `/profile/${encodeURIComponent(who.username)}` : null, role = page?.members.find((m) => m.id === uid)?.role;

  useLayoutEffect(() => {
    if (!page) return;
    const now = page.messages.filter((m) => !gone.current.has(m.id)), lo = page.messages[0]?.id ?? 0, hi = page.messages[page.messages.length - 1]?.id ?? 0;
    setLines((was) => {
      /* more than a page has come in since: what is above would no longer join up, so the reader starts from the new page */
      if (was.length && page.has_more && !was.some((m) => m.id >= lo)) { dug.current = false; return now; }
      return [...(page.has_more || dug.current ? was.filter((m) => m.id < lo) : []), ...now, ...was.filter((m) => m.id > hi && Date.now() - (sent.current.get(m.id) ?? 0) < 15000)];
    });
    if (!dug.current) setMore(page.has_more);
  }, [page]);

  const pin = () => { const b = feed.current; if (b) b.scrollTop = b.scrollHeight; };
  useEffect(() => { if (field.current && matchMedia("(pointer: fine)").matches) field.current.focus({ preventScroll: true }); else first.current?.focus({ preventScroll: true }); }, []);
  const end = lines[lines.length - 1]?.id;
  useLayoutEffect(() => {
    const b = feed.current; if (!b) return;
    if (keep.current !== null) { b.scrollTop = b.scrollHeight - keep.current; keep.current = null; } else if (stick.current) pin();
  }, [lines.length, end]);
  useEffect(() => { const t = field.current; if (!t) return; t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight, 140)}px`; }, [text]);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  const submit = async () => {
    const t = text.trim(); if ((!t && !shot) || busy) return;
    let body: unknown = { body: t };
    if (shot) { const f = new FormData(); f.append("image", shot.file); if (t) f.append("body", t); body = f; }
    setBusy(true); setErr("");
    try {
      const m = (await send<{ data: Msg }>(path, { method: "POST", body })).data;
      stick.current = true; sent.current.set(m.id, Date.now());
      setLines((a) => (a.some((x) => x.id === m.id) ? a : [...a, m])); setText(""); setShot(null);
      void refresh("/conversations");
    } catch (e) { setErr(why(e)); }
    setBusy(false); field.current?.focus({ preventScroll: true });
  };
  const swap = (m: Msg) => setLines((a) => a.map((x) => (x.id === m.id ? m : x)));
  const toggle = async (m: Msg, e: string) => { swap(flip(m, e)); try { swap((await send<{ data: Msg }>(`/messages/${m.id}/react`, { method: "POST", body: { emoji: e } })).data); } catch (x) { swap(m); say(why(x), true); } };
  const drop = async (m: Msg) => {
    gone.current.add(m.id); setLines((a) => a.filter((x) => x.id !== m.id)); feed.current?.focus({ preventScroll: true });
    try { await send(`${path}/${m.id}`, { method: "DELETE" }); void refresh("/conversations"); }
    catch (e) { gone.current.delete(m.id); setLines((a) => (a.some((x) => x.id === m.id) ? a : [...a, m].sort((x, y) => x.id - y.id))); say(why(e), true); }
  };
  const earlier = async () => {
    const from = lines[0]; if (!from || digging) return;
    setDigging(true);
    try {
      const r = (await send<{ data: Page }>(`${path}?before_id=${from.id}`)).data, b = feed.current;
      if (b) { keep.current = b.scrollHeight - b.scrollTop; b.focus({ preventScroll: true }); }
      dug.current = true; setMore(r.has_more); setLines((a) => [...r.messages.filter((m) => m.id < (a[0]?.id ?? Infinity)), ...a]);
    } catch (e) { say(why(e), true); }
    setDigging(false);
  };
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ""; field.current?.focus({ preventScroll: true });
    if (!f) return;
    if (!f.type.startsWith("image/")) setErr("Only pictures can be attached."); else if (f.size > HEAVY) setErr("That picture is over 4 MB. Pick a smaller one."); else { setErr(""); setShot({ file: f, url: URL.createObjectURL(f) }); }
  };

  const state = group ? (page ? `${others.map((m) => m.username).join(", ")}${others.length ? " and you" : "Only you"}` : `${c.members_count} members`) : blocked ? "Blocked" : friend?.game ? `Playing ${friend.game}` : friend?.online ? "Online" : friend ? "Offline" : "Member";

  return (
    <>
      <header className="cq__top is-chat">
        <button ref={first} className="cq__k" type="button" aria-label="All chats" onClick={back}><Icon n="left" /></button>
        {group ? <Stack who={others} s={44} /> : <Pic src={who?.avatar_url} name={title} s={44} dot={friend && !blocked ? friend.online : null} />}
        <div className="cq__who">
          <h2>{profile ? <a href={profile}>{title}</a> : title}</h2>
          <p className={!group && !blocked && (friend?.game || friend?.online) ? "is-on" : undefined}>{!group && !blocked && friend?.game && friend.game_slug ? <a href={`/games/${friend.game_slug}`}>{state}</a> : state}</p>
        </div>
        {(group || who) && <More label={group ? `More about ${title}` : `More about the chat with ${title}`}>{(off) => group
          ? <>
            {(role === "owner" || role === "admin") && <button type="button" role="menuitem" onClick={() => { off(); add(); }}>Add friends</button>}
            <button type="button" role="menuitem" onClick={() => { off(); leave(); }}>Leave group</button>
          </>
          : <>
            {profile && <a role="menuitem" href={profile}>View profile</a>}
            {blocked ? <button type="button" role="menuitem" onClick={() => { off(); void unblock(); }}>Unblock {title}</button> : <button type="button" role="menuitem" onClick={() => { off(); block(); }}>Block {title}</button>}
          </>}
        </More>}
        <button className="cq__k" type="button" aria-label="Close" onClick={close}><Icon n="x" /></button>
      </header>

      <ol className="cq__feed" ref={feed} tabIndex={-1} aria-label={`Messages with ${title}`} onScroll={() => { const b = feed.current!; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 120; }}>
        {more && <li className="cq__old"><button type="button" className="btn" disabled={digging} onClick={() => void earlier()}>Earlier messages</button></li>}
        {!page && lines.length === 0 && <li className="cq__none" role="status">{error ? <>{why(error)} <a className="lnk" href="#chats" onClick={(e) => { e.preventDefault(); void reload(); }}>Try again</a></> : "Loading the messages..."}</li>}
        {page && lines.length === 0 && (
          <li className="cq__hi">
            {group ? <Stack who={others} s={72} /> : <Pic src={who?.avatar_url} name={title} s={72} />}
            <b>{group ? `${title} is ready` : `Start a chat with ${title}`}</b>
            <span>{group ? "Everyone in it sees what you write." : friend ? "Only the two of you see this." : "You can message any member who has not blocked you. Only the two of you see this."}</span>
          </li>
        )}
        {lines.map((m, i) => {
          const prev = lines[i - 1], day = !prev || dayOf(prev.created_at) !== dayOf(m.created_at), mine = m.is_mine, by = nameOf(m.sender), pic = shotOf(m);
          const turn = !day && prev.is_mine === mine && prev.sender?.id === m.sender?.id && Date.parse(m.created_at) - Date.parse(prev.created_at) < TURN;
          return (
            <li key={m.id} className={`cq__m${mine ? " is-me" : ""}${turn ? " is-turn" : ""}`}>
              {day && <p className="cq__day">{dayOf(m.created_at)}</p>}
              <div className="cq__mr">
                {!mine && (turn ? <span className="cq__gut" aria-hidden="true" /> : <Pic src={m.sender?.avatar_url} name={by} s={32} />)}
                <div className="cq__mb">
                  {!turn && <p className="cq__mh">{mine ? <span className="sr">You</span> : group ? <b>{by}</b> : <span className="sr">{by}</span>}<time dateTime={m.created_at}>{clock(m.created_at)}</time></p>}
                  {pic && <span className="cq__ph"><img src={pic} alt={mine ? "A picture you sent" : `A picture from ${by}`} onLoad={() => { if (stick.current) pin(); }} /></span>}
                  {m.body && <p className="cq__tx">{plain(m.body)}</p>}
                  {m.reactions.length > 0 && <p className="cq__rx">{m.reactions.map((r) => <button key={r.emoji} type="button" aria-pressed={r.mine} aria-label={`${r.emoji} ${r.count}${r.mine ? ", yours" : ""}`} onClick={() => void toggle(m, r.emoji)}>{r.emoji}<i>{r.count}</i></button>)}</p>}
                </div>
                <span className={`cq__tools${react === m.id ? " is-open" : ""}`} data-popbox="">
                  {!!page?.emoji.length && <button type="button" data-pop="" aria-label="React" aria-expanded={react === m.id} onClick={() => setReact(react === m.id ? null : m.id)}><Glyph n="smile" /></button>}
                  {mine && <button type="button" aria-label="Delete this message" onClick={() => void drop(m)}><Icon n="trash" /></button>}
                  {react === m.id && <span className="cq__rp">{page?.emoji.map((e) => <button key={e} type="button" onClick={() => { void toggle(m, e); setReact(null); }}>{e}</button>)}</span>}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {blocked ? (
        <div className="cq__send is-off"><p>You blocked {title}. They cannot message you.</p><button type="button" className="btn" onClick={() => void unblock()}>Unblock</button></div>
      ) : (
        <form className="cq__send" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          {shot && <p className="cq__shot"><img src={shot.url} alt="The picture you are about to send" /><button type="button" disabled={busy} aria-label="Remove the picture" onClick={() => setShot(null)}><Icon n="x" /></button></p>}
          <div className="cq__row">
            <input ref={file} className="sr" type="file" accept="image/jpeg,image/png,image/webp,image/gif" tabIndex={-1} aria-hidden="true" onChange={pick} />
            <button type="button" className="cq__k" disabled={busy} aria-label="Attach a picture" onClick={() => file.current?.click()}><Glyph n="img" /></button>
            {/* read-only while it is being sent, not disabled: a disabled field loses the focus */}
            <textarea ref={field} value={text} readOnly={busy} maxLength={LIMIT} rows={1} placeholder={`Message ${title}`} aria-label={`Message ${title}`} onChange={(e) => { setText(e.target.value); if (err) setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }} />
            <button type="submit" className="cq__go" disabled={busy || (!text.trim() && !shot)} aria-label="Send"><Disc /></button>
          </div>
          {err ? <small className="cq__hint" role="alert">{err}</small> : text.length > 1800 && <small className="cq__hint">{LIMIT - text.length} left</small>}
        </form>
      )}
    </>
  );
}