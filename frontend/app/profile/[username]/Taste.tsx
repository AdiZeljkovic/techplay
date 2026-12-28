"use client";
import { useEffect, useState } from "react";
import { SITE } from "@/lib/api";
import { asset } from "@/lib/profile";
import { firstName, nf, rankArt, useRun } from "./Frame";

export function useTaste(u: string, on: boolean) {
  const [t, setT] = useState<any>(null);
  useEffect(() => { if (!on) return; let live = true; fetch(`/api/profile/${u}/taste`).then((r) => r.json()).then((d) => { if (live) setT(d); }).catch(() => { if (live) setT({ comparable: false }); }); return () => { live = false; }; }, [u, on]);
  return t;
}

/* One player on their grip: the picture in its bay, then the owl, the name and the size of the shelf */
const Side = ({ who, you }: { who: any; you?: boolean }) => (
  <div className="pvs__p">
    <span className="pvs__bay">{who.avatar ? <img src={who.avatar} alt="" /> : <i aria-hidden="true" />}</span>
    <span className="pvs__n">{who.rank && <img src={rankArt(who.rank)} alt="" />}<span><b>{who.name}</b><small>{you ? "You, " : ""}{nf(who.games)} games</small></span></span>
  </div>
);
const Wait = ({ text }: { text: string }) => <div className="wrap sv__body pcl pvs"><div className="pdk"><header className="pcl__head"><h1>Versus</h1></header><p className="pvs__msg">{text}</p></div></div>;

/* Two shelves on one console: a player on each grip, the match on the screen between them with what it is made of,
   and the tastes in words on the bar under it. The number is the live formula. */
export function Versus({ p }: { p: any }) {
  const u = p.user, t = useTaste(u.username, true), name = firstName(p), { play } = useRun(), [asked, setAsked] = useState(p.friend_status === "pending");
  const them = { name: u.display_name ?? u.username, avatar: asset(u.avatar_url), games: p.stats.games_count, rank: u.rank?.name };
  if (!t) return <Wait text="Comparing two shelves." />;
  if (!t.comparable) return <Wait text={t.yours_is_short ? `Add ${t.needed} games to your collection and this will tell you how close your taste is to ${name}'s.` : `${name} has not shelved enough games yet for this to mean anything.`} />;
  const words: [string, any[]][] = [["Both of you", t.shared_genres], [`Only ${name}`, t.they_love], ["Only you", t.you_love]];
  return (
    <div className="wrap sv__body pcl pvs">
      <section className="pdk pvs__c" aria-label={`Versus ${name}`}>
        <header className="pcl__head"><h1>Versus {name}</h1></header>
        <div className="pvs__g">
          <Side who={t.me} you />
          <div className="pvs__scr">
            <p className="pvs__sc"><b>{t.score}<small>%</small></b><span>{t.verdict}</span><small>{nf(t.counts.shared)} of your {nf(t.counts.yours)} games in common</small></p>
            <ul className="pvs__at">{t.breakdown.map((b: any) => <li key={b.key}><span>{b.label}<small>counts for {b.weight}%</small></span><b>{b.percent}%</b><i aria-hidden="true"><u style={{ width: `${Math.max(b.percent, 1)}%` }} /></i></li>)}</ul>
          </div>
          <Side who={them} />
        </div>
        <div className="pvs__bar">
          <dl className="pvs__t">{words.filter(([, l]) => l.length > 0).map(([k, l]) => <div key={k}><dt>{k}</dt><dd>{l.map((g: any) => g.name).join(", ")}</dd></div>)}</dl>
          <button type="button" className="pill" disabled={asked} onClick={() => { setAsked(true); play(760); }}>{asked ? "Request sent" : "Add friend"}<span className="disc" aria-hidden="true" /></button>
        </div>
      </section>
      {t.shared_games.length > 0 && <section aria-labelledby="sv-both"><div className="sv__h"><h2 id="sv-both">Both on your shelves</h2></div><ul className="gm__vg">{t.shared_games.map((g: any) => <li key={g.slug}><a href={`${SITE}/games/${g.slug}`} title={g.name}>{g.cover_url && <img src={g.cover_url} alt={g.name} loading="lazy" referrerPolicy="no-referrer" />}</a></li>)}</ul></section>}
      <p className="sv__fine">The same sum as the live Taste Match, run here on both public shelves. Wishlists do not count: a wishlist is who someone would like to be.</p>
    </div>
  );
}
