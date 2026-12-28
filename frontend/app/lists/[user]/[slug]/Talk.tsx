"use client";
import "../../../_shared/thread.css";
import { useState, type FormEvent } from "react";
import { useSession } from "@/components/Session";
import { ApiError, say, send, useApi, why } from "@/lib/client";
import { ago } from "@/lib/format";
import { picture } from "@/lib/picture";

/* What people say under a list (GameListController). Flat, oldest first; no votes and no replies, because the portal keeps none
   for a list. A comment comes off by whoever wrote it or by the list's author. It wears the shared thread's classes. */
export type Said = { id: number; body: string; created_at: string; user?: { username?: string | null; display_name?: string | null; avatar_url?: string | null } | null };
/* The API stores plain text with its signs escaped; React escapes again, so they are turned back first */
const plain = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&");

export function Talk({ id, first, author, off, empty }: { id: number; first: Said[]; author: string; off?: string; empty: string }) {
  const { user, ready, account } = useSession(), member = ready && user === "member";
  /* the page may be a few minutes old, the conversation should not be */
  const live = useApi(`/game-lists/${id}/comments`), all = (live.data?.data ?? first) as Said[];
  const [t, setT] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sure, setSure] = useState<number | null>(null), [going, setGoing] = useState<number | null>(null);
  const put = (f: (x: Said[]) => Said[]) => live.put((d: any) => ({ ...(d ?? {}), data: f(d?.data ?? first) }));

  const post = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !t.trim()) return;
    setBusy(true); setErr("");
    try { const r = await send(`/game-lists/${id}/comments`, { method: "POST", body: { body: t.trim() } }); put((x) => [...x, r.data]); setT(""); } catch (x) { const m = x instanceof ApiError ? x.of("body") : null; if (m) setErr(m); else say(why(x), "bad"); }
    setBusy(false);
  };
  const drop = async (c: number) => {
    if (sure !== c) { setSure(c); setTimeout(() => setSure((s) => (s === c ? null : s)), 3000); return; }
    setGoing(c); setSure(null);
    try { await send(`/game-lists/${id}/comments/${c}`, { method: "DELETE" }); put((x) => x.filter((y) => y.id !== c)); } catch (x) { say(why(x), "bad"); }
    setGoing(null);
  };

  return (
    <section className="cm cth" aria-labelledby="lvw-cm">
      <h2 id="lvw-cm">What people say{all.length > 0 && <small>{all.length}</small>}</h2>
      {off ? <p className="cth__off">{off}</p> : <>
        <div className="for-member">
          <form className="cp cth__cp" onSubmit={(e) => void post(e)}>
            <label className="sr" htmlFor="lvw-cm-t">Write a comment</label>
            <textarea id="lvw-cm-t" rows={3} maxLength={1000} placeholder="Add to the conversation" value={t} aria-invalid={!!err} onChange={(e) => { setT(e.target.value); setErr(""); }} />
            <div className="cth__row"><span className="cm__0" role="alert">{err}</span><button className="cmd" type="submit" disabled={busy || !t.trim()}>{busy ? "Posting" : "Post"}</button></div>
          </form>
        </div>
        <div className="aj for-guest">
          <div className="aj__t"><h3>Join the conversation</h3><p>A free account lets you comment, and make lists of your own.</p></div>
          <div className="aj__a"><a className="pill" href="/register">Join TechPlay<span className="disc" aria-hidden="true" /></a><a className="lnk" href="/login">Sign in</a></div>
        </div>
      </>}
      {all.length > 0 ? <ul>{all.map((c) => {
        const u = c.user?.username ?? "", gone = !u || u.startsWith("deleted_user_"), who = gone ? "A removed account" : c.user?.display_name || u, face = picture(c.user?.avatar_url), mine = member && !!account && (account.username === u || account.username === author);
        return (
          <li key={c.id}>
            <p className="cm__h">{face && !gone ? <img src={face} alt="" width={32} height={32} loading="lazy" referrerPolicy="no-referrer" /> : <i aria-hidden="true">{who.slice(0, 1)}</i>}{gone ? <b>{who}</b> : <a href={`/profile/${encodeURIComponent(u)}`}><b>{who}</b></a>}<span suppressHydrationWarning>{ago(c.created_at)}</span></p>
            <p className="cm__t">{plain(c.body)}</p>
            {mine && <p className="cth__a"><button type="button" className="cm__r cth__rp" disabled={going === c.id} onClick={() => void drop(c.id)}>{going === c.id ? "Deleting" : sure === c.id ? "Press again to delete" : "Delete"}</button></p>}
          </li>
        );
      })}</ul> : !off && <p className="cm__0">{empty}</p>}
    </section>
  );
}
