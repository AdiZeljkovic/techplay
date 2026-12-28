"use client";
import { useEffect, useState } from "react";
import { useSession } from "@/components/Session";
import { useApi } from "@/lib/client";
import { away, begin, begun, isNew, mark, putAway } from "@/lib/newcomer";
import { ratingsPath } from "@/lib/profile";

/* What is left for somebody new, on the front page until all of it is done or they put it away. Every tick is read from the
   account. A member who already had games when this first looked is not new to the site and never sees it. */
export function FirstSteps() {
  const { user, ready, account, me } = useSession(), [on, setOn] = useState(false);
  useEffect(() => {
    if (!ready || user !== "member" || !account || !me || me.id !== account.id || !isNew(account) || away(account)) { setOn(false); return; }
    if (me.games === 0) begin(account);
    setOn(begun(account));
  }, [ready, user, account, me]);
  const links = useApi<{ data?: { provider: string }[] }>(on ? "/connected-accounts" : null), ratings = useApi<any>(on && me ? ratingsPath(me.username) : null);
  if (!on || !me || !links.data || !ratings.data) return null;
  const steps: [string, string, string, boolean][] = [
    ["Put games on your shelf", "Bring them over or pick a few", "/welcome", me.games > 0],
    ["Connect a platform", "Hours and achievements come with it", "/settings?section=connections", !!links.data.data?.some((l) => l.provider !== "gw2")],
    ["Rate a game", "Open any game you have played", `/profile/${encodeURIComponent(me.username)}?tab=library`, Number(ratings.data.data?.summary?.count ?? 0) > 0],
    ["Add a picture", "So people know you in the comments", "/settings?section=profile", !!me.avatar],
  ], left = steps.filter((s) => !s[3]).length;
  if (!left) return null;
  return (
    <section className="wrap fst" aria-labelledby="h-fst">
      <header><h2 id="h-fst">First steps</h2><p>{steps.length - left} of {steps.length} done</p><button type="button" onClick={() => { putAway(account); setOn(false); }}>Hide this</button></header>
      <ol>{steps.map(([t, d, href, done]) => <li key={t} className={done ? "is-done" : undefined}>{done ? <span><b>{t}</b><small>Done</small></span> : <a href={href} onClick={() => { if (href.startsWith("/settings?section=connections")) mark("checklist_steam_click"); }}><b>{t}</b><small>{d}</small></a>}</li>)}</ol>
    </section>
  );
}
