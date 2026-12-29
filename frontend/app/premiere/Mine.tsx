"use client";
import { useSession } from "@/components/Session";

/* The member's half of the library block. The page itself is the same for everyone, so these parts wait for the session. */
const nf = (n: number) => n.toLocaleString("en-GB");
export const LibTitle = () => { const { me } = useSession(); return <span className="for-member">{me ? `Your library, ${me.first}` : "Your library"}</span>; };
export function LibMine() {
  const { me } = useSession();
  if (!me) return null;
  return (
    <>
      <p className="lib__n for-member"><span><b>{nf(me.games)}</b> games</span><i>, </i><span><b>{nf(me.backlog)}</b> in the backlog</span><i>, and </i><span><b>{nf(me.toNext)}</b> XP to Level {me.level + 1}</span><i>.</i></p>
      {me.playing.length > 0 && <div className="lib__next for-member">{me.playing.slice(0, 2).map((p, i) => <a key={p.slug} href={`/games/${p.slug}`}>{p.cover && <img src={p.cover} alt="" loading="lazy" referrerPolicy="no-referrer" />}<span><small>{i === 0 ? "Continue" : "Also playing"}</small><b>{p.name}</b></span></a>)}</div>}
    </>
  );
}
/* the way in for a member, in the Community row */
export function Quests() {
  const { me, account } = useSession(), who = me?.username ?? account?.username;
  return <a className="pill for-member" href={who ? `/profile/${who}?tab=progression` : "/login"}>Your quests<span className="disc" aria-hidden="true" /></a>;
}
export function LibGo() {
  const { me, account } = useSession(), who = me?.username ?? account?.username;
  return <div className="lib__cta for-member"><a className="pill" href={who ? `/profile/${who}?tab=library` : "/login"}>Open library<span className="disc" aria-hidden="true" /></a><a className="lnk" href="/settings?section=connections">Manage stores</a></div>;
}