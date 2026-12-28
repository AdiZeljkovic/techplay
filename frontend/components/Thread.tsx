"use client";
import "../app/_shared/thread.css";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/Session";
import { ApiError, say, send, useApi, why } from "@/lib/client";
import { noteOf, type Note } from "@/lib/notes";

/* One way to talk under anything a person made: an article, a guide, a review of ours, a list.
   It wears the article's comment look (.cm, .cp, .aj), so a reply reads the same wherever it is.
   The page hands over the comments it was rendered with, so they are in the HTML; the browser then asks for the current ones,
   with the reader's own votes and their own comments that still wait for an editor. */
export type { Note };

/* What is being talked about. A list keeps its own comments (GameListController): flat, oldest first, no votes, and they can be
   deleted by whoever wrote them or by the list's author. Everything else is CommentController's, which has no edit or delete. */
export type On = { type: "article" | "review" | "guide" | "profile" | "rating"; id: number } | { list: number; owner?: string };

type Props = {
  id: string;                 // heading id, unique on the page
  title?: string;
  items: Note[];              // what the server render already had
  on?: On;                    // without it the thread can only be read
  from: string;               // where a guest came from, for the join links
  flat?: boolean;             // no replies (lists)
  off?: string;               // the author turned comments off: why, in their words
  empty?: string;
  me?: unknown;               // no longer read: the commenter is the session's member
};

/* Up and down, as CommentController::vote: the score is what other members think of a comment, and it is what reputation is built from.
   Pressing the same arrow again takes the vote back. */
const Up = ({ down }: { down?: boolean }) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={down ? "M3 6l5 5 5-5" : "M3 10l5-5 5 5"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
function Vote({ n, from, own }: { n: Note; from: string; own: boolean }) {
  const [{ v, s }, set] = useState({ v: n.vote ?? null, s: n.score ?? 0 }), busy = useRef(false);
  useEffect(() => set({ v: n.vote ?? null, s: n.score ?? 0 }), [n.vote, n.score]);
  const cast = async (k: "up" | "down") => {
    if (busy.current) return;
    const was = { v, s }, w = (x: typeof v) => (x === "up" ? 1 : x === "down" ? -1 : 0), next = v === k ? null : k;
    busy.current = true; set({ v: next, s: s - w(v) + w(next) });
    try { const r = await send(`/comments/${n.id}/vote`, { method: "POST", body: { type: k } }); set({ v: r?.user_vote ?? null, s: Number(r?.score ?? 0) }); }
    catch (e) { set(was); say(why(e), "bad"); }
    busy.current = false;
  };
  const b = (k: "up" | "down") => <button type="button" className={`cth__vb is-${k}`} aria-pressed={v === k} aria-label={k === "up" ? `Vote up ${n.who}` : `Vote down ${n.who}`} onClick={() => void cast(k)}><Up down={k === "down"} /></button>;
  const g = (k: "up" | "down") => <a className={`cth__vb is-${k}`} href={`/login?from=${from}`} aria-label="Sign in to vote"><Up down={k === "down"} /></a>;
  return (<>
    <span className={`cth__v for-member${v ? ` is-${v}` : ""}`}>{!own && b("up")}<b aria-label={`Score ${s}`}>{s}</b>{!own && b("down")}</span>
    <span className="cth__v for-guest">{g("up")}<b aria-label={`Score ${s}`}>{s}</b>{g("down")}</span>
  </>);
}

const Face = ({ n }: { n: Note }) => n.avatar ? <img src={n.avatar} alt="" width={32} height={32} loading="lazy" referrerPolicy="no-referrer" /> : <i aria-hidden="true">{n.who.slice(0, 1)}</i>;

/* onPost answers with what the server said when that is more than "posted": a held comment has to say it is held */
function Box({ id, label, place, onPost, small }: { id: string; label: string; place: string; onPost: (t: string) => Promise<string | void>; small?: boolean }) {
  const [t, setT] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [said, setSaid] = useState("");
  const post = async () => {
    if (!t.trim() || busy) return;
    setBusy(true); setErr(""); setSaid("");
    /* what was typed stays until the server has it */
    try { const m = await onPost(t.trim()); setT(""); setSaid(m ?? ""); } catch (e) { setErr(why(e)); }
    setBusy(false);
  };
  return (
    <form className={`cp cth__cp${small ? " cth__cp--r" : ""}`} onSubmit={(e) => { e.preventDefault(); void post(); }}>
      <label className="sr" htmlFor={id}>{label}</label>
      <textarea id={id} rows={small ? 2 : 3} maxLength={1000} placeholder={place} value={t} aria-invalid={!!err} aria-describedby={err ? `${id}-e` : undefined} onChange={(e) => { setT(e.target.value); if (err) setErr(""); }} autoFocus={small} />
      <div className="cth__row">
        <span className="cth__n">{t.length >= 800 ? `${1000 - t.length} characters left` : ""}</span>
        <button className="cmd" type="submit" disabled={busy || !t.trim()}>{busy ? "Sending…" : small ? "Reply" : "Post"}</button>
      </div>
      {err && <p className="cth__er" id={`${id}-e`} role="alert">{err}</p>}
      {said && <p className="cth__sd" role="status">{said}</p>}
    </form>
  );
}

type Tools = { from: string; list: boolean; talk: boolean; flat?: boolean; mine: (n: Note) => boolean; owner: boolean; reply: (to: Note, t: string) => Promise<string | void>; remove: (n: Note) => Promise<void> };
function Item({ n, x, depth = 0 }: { n: Note; x: Tools; depth?: number }) {
  const [open, setOpen] = useState(false), [flag, setFlag] = useState<"" | "busy" | "done">(""), [del, setDel] = useState<"" | "ask" | "busy">("");
  const own = x.mine(n), who = n.username ? <a href={`/profile/${n.username}`}><b>{n.who}</b></a> : <b>{n.who}</b>;
  const report = async () => {
    setFlag("busy");
    try { await send("/reports", { method: "POST", body: { reportable_type: x.list ? "list_comment" : "comment", reportable_id: n.id } }); setFlag("done"); }
    /* 409: they had reported it before, which is the same as reported */
    catch (e) { if (e instanceof ApiError && e.status === 409) setFlag("done"); else { setFlag(""); say(why(e), "bad"); } }
  };
  const remove = async () => { if (del !== "ask") { setDel("ask"); return; } setDel("busy"); try { await x.remove(n); } catch (e) { setDel(""); say(why(e), "bad"); } };
  return (
    <li>
      <p className="cm__h"><Face n={n} />{who}{n.staff ? <span>Staff</span> : n.rank && <span>{n.rank}</span>}{n.held && <span>Waiting for an editor</span>}<span>{n.when}</span></p>
      <p className="cm__t">{n.text}</p>
      {/* a held comment is seen by its author alone: there is nothing to vote on, answer or report */}
      {n.held ? <p className="cth__sd">Only you can see this until an editor has read it.</p> : x.talk && <p className="cth__a">
        {!x.list && <Vote n={n} from={x.from} own={own} />}
        {!x.flat && depth < 2 && <>
          <button type="button" className="cm__r for-member" aria-expanded={open} onClick={() => setOpen(!open)}>Reply</button>
          <a className="cm__r for-guest" href={`/login?from=${x.from}`}>Reply</a>
        </>}
        {x.list && (own || x.owner) && <button type="button" className="cm__r cth__rp for-member" disabled={del === "busy"} onClick={() => void remove()} onBlur={() => setDel((d) => (d === "ask" ? "" : d))}>{del === "busy" ? "Deleting…" : del === "ask" ? "Press again to delete" : "Delete"}</button>}
        {!own && <button type="button" className="cm__r cth__rp for-member" disabled={!!flag} onClick={() => void report()}>{flag === "done" ? "Reported, thank you" : flag ? "Sending…" : "Report"}</button>}
      </p>}
      {open && <Box id={`r-${n.id}`} label={`Reply to ${n.who}`} place={`Reply to ${n.who}`} small onPost={async (t) => { const m = await x.reply(n, t); setOpen(false); if (m) say(m); }} />}
      {(n.replies?.length ?? 0) > 0 && <ul>{n.replies!.map((r) => <Item key={r.id} n={r} x={x} depth={depth + 1} />)}</ul>}
    </li>
  );
}

const tally = (n: Note[]): number => n.reduce((k, x) => k + 1 + tally(x.replies ?? []), 0);

export function Thread({ id, title = "Comments", items, on, from, flat, off, empty = "Nothing here yet. Start it." }: Props) {
  const { ready, account } = useSession();
  const list = on && "list" in on ? on : null, topic = on && "type" in on ? on : null;
  const path = list ? `/game-lists/${list.list}/comments` : topic ? `/comments/${topic.type}/${topic.id}` : null;
  const { data, error, reload } = useApi<any>(ready ? path : null);
  /* written here and not yet in what the server sent; taken off; and the pages after the first */
  const [mine, setMine] = useState<{ to: Note["id"] | null; n: Note }[]>([]), [gone, setGone] = useState<Note["id"][]>([]), [more, setMore] = useState<Note[]>([]), [busy, setBusy] = useState(false);

  const seen = new Set<Note["id"]>(), once = (l: Note[]) => l.filter((n) => !gone.includes(n.id) && !seen.has(n.id) && !!seen.add(n.id));
  const first = data ? ((data.data ?? []) as any[]).map(noteOf) : items;
  /* The API answers ten at a time and the page may have been rendered with more: the older ones stay where they were */
  const got = [...first, ...more], last = Math.min(...got.map((n) => Number(n.id))), old = data?.meta ? items.filter((n) => Number(n.id) < last) : [];
  const add = (to: Note["id"] | null, l: Note[]): Note[] => { const m = mine.filter((x) => x.to === to).map((x) => x.n); return once(to === null && !list ? [...m, ...l] : [...l, ...m]).map((n) => ({ ...n, replies: add(n.id, n.replies ?? []) })); };
  const all = add(null, [...got, ...old]), total = Math.max(all.length, Number(data?.meta?.total ?? 0)), count = total - all.length + tally(all);

  const post = async (to: Note | null, t: string) => {
    const r = await (list ? send(path!, { method: "POST", body: { body: t } }) : send("/comments", { method: "POST", body: { content: t, commentable_type: topic!.type, commentable_id: topic!.id, parent_id: to?.id ?? null } }));
    if (r?.data?.id) setMine((m) => [{ to: to?.id ?? null, n: noteOf(r.data) }, ...m]);
    return r?.status === "pending" ? (r.message as string) : undefined;
  };
  const next = async () => {
    setBusy(true);
    try { const r = await send(`${path}?page=${Math.floor(all.length / Number(data?.meta?.per_page ?? 10)) + 1}`); setMore((m) => [...m, ...((r?.data ?? []) as any[]).map(noteOf)]); } catch (e) { say(why(e), "bad"); }
    setBusy(false);
  };
  const x: Tools = {
    from, list: !!list, talk: !!on && !off, flat: flat || !!list, owner: !!list?.owner && list.owner === account?.username,
    mine: (n) => !!n.username && n.username === account?.username, reply: post,
    remove: async (n) => { await send(`${path}/${n.id}`, { method: "DELETE" }); setGone((g) => [...g, n.id]); },
  };
  if (!on && !off && all.length === 0) return null;
  return (
    <section className="cm cth" aria-labelledby={id}>
      <h2 id={id}>{title}{count > 0 && <small>{count}</small>}</h2>
      {off ? <p className="cth__off">{off}</p> : on && <>
        <div className="for-member"><Box id={`${id}-t`} label="Write a comment" place="Add to the conversation" onPost={(t) => post(null, t)} /></div>
        <div className="aj for-guest">
          <div className="aj__t"><h3>Join the conversation</h3><p>A free account lets you reply, and keeps your whole library, from Steam, Xbox, PlayStation, GOG and Epic, in one place.</p></div>
          <div className="aj__a"><a className="pill" href={`/register?from=${from}`}>Join TechPlay<span className="disc" aria-hidden="true" /></a><a className="lnk" href={`/login?from=${from}`}>Sign in</a></div>
        </div>
      </>}
      {all.length > 0 ? <ul>{all.map((n) => <Item key={n.id} n={n} x={x} />)}</ul>
        : error ? <p className="cm__0">The comments did not load.&nbsp;<button type="button" className="cm__r" onClick={() => void reload()}>Try again</button></p>
        : !off && <p className="cm__0">{empty}</p>}
      {total > all.length && <button type="button" className="btn cth__more" disabled={busy} onClick={() => void next()}>{busy ? "Loading…" : "Older comments"}</button>}
    </section>
  );
}
