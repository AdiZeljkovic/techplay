"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { useApi, why, type ApiError } from "@/lib/client";
import { ago } from "@/lib/format";
import { standing } from "@/lib/ranks";
import { nameOf, type Friend, type Hub } from "./data";
import { Glyph, Pic } from "./bits";

type Found = { results: { id: number; title: string; slug: string; image: string | null; category: string }[] };

/* What production's Social Hub kept beside the messages: the friend requests waiting for an answer, the friends with
   what they are doing (a press opens the chat), the people you may know, and the members you blocked. The field above finds
   any member by name: your own friends from the list, everyone else from the site's member search. */
export function Friends({ hub, error, retry, mine, open, act }: { hub?: Hub; error: ApiError | null; retry: () => void; mine?: number; open: (username: string) => void; act: (path: string, method: "POST" | "DELETE", ok: string, body?: unknown) => Promise<boolean> }) {
  const body = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false), [busy, setBusy] = useState(0), [q, setQ] = useState(""), [term, setTerm] = useState("");
  useEffect(() => { const t = setTimeout(() => setTerm(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const find = useApi<Found>(term.length > 1 ? `/search/users?q=${encodeURIComponent(term)}` : null, { fresh: 30000 });
  /* the row that was pressed is gone afterwards, so the list takes the focus */
  const run = async (id: number, path: string, method: "POST" | "DELETE", ok: string, data?: unknown, stay = false) => { setBusy(id); const done = await act(path, method, ok, data); setBusy(0); if (done && !stay) body.current?.focus({ preventScroll: true }); };
  const accept = (id: number) => run(id, `/friends/accept/${id}`, "POST", "Friend added.");
  const decline = (id: number) => run(id, `/friends/decline/${id}`, "POST", "Request declined.");
  const ask = (id: number, username: string) => run(id, "/friends/request", "POST", "Request sent.", { username }, true);
  const unblock = (id: number, name: string) => run(id, `/friends/block/${id}`, "DELETE", `${name} unblocked.`);

  const row = (f: Friend) => (
    <li key={f.id}><button type="button" className="cq__pb" onClick={() => open(f.username)}>
      <Pic src={f.avatar_url} name={nameOf(f)} s={44} dot={f.online} />
      <span className="cq__pt"><b>{nameOf(f)}</b><small className={f.game || f.online ? "is-on" : undefined}>{f.game ? `Playing ${f.game}` : f.online ? "Online" : "Offline"}</small></span>
      <span className="sr">Open the chat</span><span className="cq__k" aria-hidden="true"><Glyph n="talk" /></span>
    </button></li>
  );
  const add = (id: number, username: string, name: string) => { const sent = !!hub?.sent.includes(id); return <button type="button" className="btn cq__sm" disabled={sent || busy === id} onClick={() => ask(id, username)}>{sent ? "Request sent" : "Add friend"}<span className="sr"> {name}</span></button>; };

  if (!hub) return <div className="cq__body" ref={body} tabIndex={-1}><p className="cq__none" role="status">{error ? <>{why(error)} <a className="lnk" href="#friends" onClick={(e) => { e.preventDefault(); retry(); }}>Try again</a></> : "Loading your friends..."}</p></div>;

  const rank = (f: Friend) => (f.game ? 0 : f.online ? 1 : 2), friends = [...hub.friends].sort((a, b) => rank(a) - rank(b));
  const low = q.trim().toLowerCase(), own = low.length > 1 ? friends.filter((f) => `${f.username} ${f.display_name ?? ""}`.toLowerCase().includes(low)) : [];
  const others = low.length > 1 ? (find.data?.results ?? []).filter((r) => r.id !== mine && !friends.some((f) => f.id === r.id)) : [];
  const asked = (id: number) => hub.requests.some((r) => r.id === id), barred = (id: number) => hub.blocked.some((b) => b.id === id);
  const waiting = low !== term.toLowerCase() || find.loading;

  return (
    <>
      <div className="cq__find"><label className="cq__q"><Icon n="search" /><span className="sr">Find a member</span><input type="search" value={q} maxLength={100} autoComplete="off" spellCheck={false} placeholder="Find a member" onChange={(e) => setQ(e.target.value)} /></label></div>
      <div className="cq__body" ref={body} tabIndex={-1}>
        {low.length > 1 ? (
          <section aria-label="Members found">
            <ul className="cq__ppl">
              {own.map(row)}
              {others.map((r) => (
                <li key={r.id}>
                  <Pic src={r.image} name={r.title} s={44} /><span className="cq__pt"><b>{r.title}</b><small>{standing(r.category)}</small></span>
                  {barred(r.id) ? <button type="button" className="btn cq__sm" disabled={busy === r.id} onClick={() => unblock(r.id, r.title)}>Unblock<span className="sr"> {r.title}</span></button> : <>
                    {asked(r.id) ? <button type="button" className="cq__yes" disabled={busy === r.id} onClick={() => accept(r.id)}>Accept<span className="sr"> {r.title}</span></button> : add(r.id, r.slug, r.title)}
                    <button type="button" className="cq__k" aria-label={`Message ${r.title}`} onClick={() => open(r.slug)}><Glyph n="talk" /></button>
                  </>}
                </li>
              ))}
            </ul>
            {!own.length && !others.length && <p className="cq__none" role="status">{waiting ? "Looking..." : find.error ? why(find.error) : "No member by that name."}</p>}
          </section>
        ) : (
          <>
            {hub.requests.length > 0 && (
              <section aria-labelledby="cq-h-asks">
                <h3 id="cq-h-asks">Requests</h3>
                <ul className="cq__ppl">{hub.requests.map((a) => { const n = nameOf(a.user); return (
                  <li key={a.id}>
                    <Pic src={a.user.avatar_url} name={n} s={44} /><span className="cq__pt"><b>{n}</b><small>Asked {ago(a.created_at)}</small></span>
                    <button type="button" className="cq__yes" disabled={busy === a.id} onClick={() => accept(a.id)}>Accept<span className="sr"> {n}</span></button>
                    <button type="button" className="cq__k" disabled={busy === a.id} aria-label={`Decline ${n}`} onClick={() => decline(a.id)}><Icon n="x" /></button>
                  </li>
                ); })}</ul>
              </section>
            )}
            <section aria-labelledby="cq-h-fr">
              <h3 id="cq-h-fr">Friends</h3>
              {friends.length === 0 ? <p className="cq__none">No friends yet. Find a member above, or add people from their profile.</p> : <ul className="cq__ppl">{friends.map(row)}</ul>}
            </section>
            <section aria-labelledby="cq-h-may">
              <h3 id="cq-h-may">People you may know</h3>
              {hub.suggestions.length === 0 ? <p className="cq__none">Suggestions appear once your friends have friends you don&apos;t.</p> : (
                <ul className="cq__ppl">{hub.suggestions.map((s) => (
                  <li key={s.id}>
                    <Pic src={s.avatar_url} name={nameOf(s)} s={44} /><span className="cq__pt"><b>{nameOf(s)}</b><small>{s.mutual_friends} mutual friend{s.mutual_friends === 1 ? "" : "s"}</small></span>
                    {add(s.id, s.username, nameOf(s))}
                  </li>
                ))}</ul>
              )}
            </section>
            <section>
              <button type="button" className="cq__fold" aria-expanded={shown} aria-controls="cq-gone" onClick={() => setShown(!shown)}>Blocked<i aria-hidden="true" /></button>
              <div id="cq-gone" hidden={!shown}>
                {hub.blocked.length === 0 ? <p className="cq__none">Nobody blocked.</p> : (
                  <ul className="cq__ppl">{hub.blocked.map((b) => (
                    <li key={b.id}>
                      <Pic src={b.avatar_url} name={b.username} s={44} /><span className="cq__pt"><b>{b.username}</b><small>Cannot message you</small></span>
                      <button type="button" className="btn cq__sm" disabled={busy === b.id} onClick={() => unblock(b.id, b.username)}>Unblock<span className="sr"> {b.username}</span></button>
                    </li>
                  ))}</ul>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}