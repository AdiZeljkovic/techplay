"use client";
import { useEffect, useMemo, useState } from "react";
import { useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import story from "./story.json";

type S = { id: string; name: string; order: number; stories: { id: number; name: string; timeline: string | null; level: number | null; races: string[]; quests: number[] }[] };

/* The saga as a road, per character and always "detected". A season that branches has no denominator: 49 of 137 would read as a third done for someone who may have finished. */
export function Story() {
  const { snap, main, setMain, chosen, quests } = useAccount(), h = snap.hero, c = main;
  const [seen, setSeen] = useState<number[] | null | undefined>(undefined);
  useEffect(() => { let live = true; setSeen(undefined); if (!c) { setSeen(null); return; } quests(c.name).then((q) => { if (live) setSeen(q && q.length ? q : null); }).catch(() => { if (live) setSeen(null); }); return () => { live = false; }; }, [c, quests]);
  const seasons = useMemo(() => {
    if (!seen || !c) return [];
    const done = new Set(seen);
    return (story as S[]).flatMap((s) => {
      const rows = s.stories.filter((st) => !st.races.length || !c.race || st.races.includes(c.race)).map((st) => ({ ...st, seen: st.quests.filter((q) => done.has(q)).length, total: st.quests.length }));
      if (!rows.length) return [];
      const branches = rows.some((r) => r.races.length > 0);
      return [{ ...s, rows, seen: rows.reduce((n, r) => n + r.seen, 0), total: branches ? null : rows.reduce((n, r) => n + r.total, 0), branches }];
    });
  }, [seen, c]);
  const chapters = seasons.reduce((n, s) => n + s.rows.filter((r) => r.seen > 0).length, 0), started = seasons.filter((s) => s.seen > 0).length, who = [c?.race, c?.profession, c ? `level ${c.level}` : null].filter(Boolean).join(", ");
  const known = !!seen;
  return (
    <main id="main" className="tyr">
      <Banner art="story" on="Hero" hero="Story" title={!c ? "Your story" : known ? `Story detected on ${c.name}` : seen === undefined ? c.name : `Nothing read for ${c.name} yet`} line={who || "Story progress is read from your own account, one character at a time."} />
      <div className="wrap tyr__next">
        <SampleNote />
        {(h?.chars.length ?? 0) > 1 && <div className="tyr__find tyr__find3"><label><span>Character</span><select value={chosen ?? c?.name ?? ""} onChange={(e) => setMain(e.target.value)}>{h!.chars.map((x) => <option key={x.name} value={x.name}>{x.name}, {[x.race, x.profession, `level ${x.level}`].filter(Boolean).join(", ")}</option>)}</select></label></div>}
        {seen === undefined ? <p className="tyr__none" role="status">Reading the story</p> : !known ? <p className="tyr__none">We could not read this character's story. That is not the same as it being empty. Story needs the characters permission on your key.</p> : (
          <>
            <ul className="tyr__facts"><li><b>{seen!.length}</b><span>story steps detected</span></li><li><b>{chapters}</b><span>chapters with a step detected</span></li><li><b>{started}</b><span>seasons with a step detected</span></li></ul>
            <div className="tyr__two">
              <ol className="tyr__road2" aria-label="Chapters by season">
                {seasons.map((s, i) => (
                  <li key={s.id} id={`season-${i}`} className={s.seen > 0 ? "is-on" : ""}>
                    <details open={s.seen > 0 && (!s.total || s.seen < s.total)}>
                      <summary><h2>{s.name}</h2><b>{s.total ? `${s.seen} / ${s.total}` : `${s.seen} steps seen`}</b></summary>
                      {s.branches && <p className="tyr__fine">This one branches, by race and by choices made when the character was created. The game does not say which branch was taken, so there is no honest total to show.</p>}
                      <ul>{s.rows.map((r) => <li key={r.id} className={r.seen ? "is-on" : ""}><span>{r.name}{r.races.length > 0 && <small>{r.races.join(", ")} only</small>}</span><em>{s.total && r.total ? `${r.seen} / ${r.total}` : `${r.seen} seen`}</em></li>)}</ul>
                    </details>
                    {!!s.total && <div className="tyr__bar2"><i><u style={{ width: `${s.seen / s.total * 100}%` }} /></i></div>}
                  </li>
                ))}
              </ol>
              <div>
                <section className="tyr__sec"><h2>Seasons at a glance</h2><ul className="tyr__jump">{seasons.map((s, i) => <li key={s.id}><a href={`#season-${i}`}>{s.name}</a><span>{s.total ? `${s.seen} / ${s.total}` : `${s.seen} seen`}</span></li>)}</ul></section>
                <section className="tyr__sec tyr__gap"><h2>Why it says "detected"</h2><p>Story is recorded per character and the quest data can lag behind what you have actually played, so this is what we can detect on {c!.name}, not a claim about your account. Chapters your race never gets are not counted.</p></section>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
