"use client";
import { useState } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { say, send, useApi, why } from "@/lib/client";

/* What a reader does with a list: like it, or pass the link on. Its author gets the way back to the editor instead of a like of their own. */
export function Social({ id, by, path, read, likes }: { id: number; by: string; path: string; read: string; likes: number }) {
  const { user, ready, account } = useSession(), member = ready && user === "member", own = member && account?.username === by;
  /* the page itself is the same for everyone, so whether you like this list is asked here */
  const mine = useApi(member ? read : null), now = mine.data?.data;
  const [busy, setBusy] = useState(false);
  const liked = !!now?.liked_by_me, count = Number(now?.likes_count ?? likes);
  const like = async () => {
    if (busy || !now) return;
    const set = (on: boolean, c: number) => mine.put((d: any) => ({ ...d, data: { ...d.data, liked_by_me: on, likes_count: Math.max(0, c) } }));
    setBusy(true); set(!liked, count + (liked ? -1 : 1));
    try { const r = (await send(`/game-lists/${id}/like`, { method: "POST" })).data; set(r.liked, r.likes_count); } catch (e) { set(liked, count); say(why(e), "bad"); }
    setBusy(false);
  };
  const copy = async () => { try { await navigator.clipboard.writeText(location.origin + path); say("Link copied."); } catch { say("Your browser did not let us copy. Take the address from the bar above.", "bad"); } };
  const words = <>{liked ? "Liked" : "Like"}{count > 0 && <b>{count.toLocaleString("en-US")}</b>}</>;
  return (
    <p className="lvw__do">
      {own ? <><a href={`/lists?edit=${id}`}>Edit this list</a>{count > 0 && <span>{count === 1 ? "1 like" : `${count.toLocaleString("en-US")} likes`}</span>}</>
        : member ? <button type="button" aria-pressed={liked} disabled={busy || !now} onClick={() => void like()}>{words}</button> : <a href="/login" aria-label="Sign in to like this list">{words}</a>}
      <button type="button" onClick={() => void copy()}><Icon n="share" />Copy link</button>
    </p>
  );
}
