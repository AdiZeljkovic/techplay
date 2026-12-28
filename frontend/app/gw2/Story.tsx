"use client";
import { CharacterPick, Gate, Notice, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { Banner } from "./Frame";
import type { Gw2Story } from "./types";

/* The saga as a road, per character and always "detected". A season that branches has no denominator: 49 of 137 would read as a third done for someone who may have finished. */
export function Story() {
  const q = useGw2<Gw2Story>("/gw2/story", { keep: true }), d = q.data, c = d?.characters.find((x) => x.name === d.character), known = !!d?.known;
  const seasons = (d?.seasons ?? []).filter((s) => s.stories.length), chapters = seasons.reduce((n, s) => n + s.stories.filter((r) => r.steps_seen > 0).length, 0), started = seasons.filter((s) => s.steps_seen > 0).length;
  const who = c ? [c.race, c.profession, `level ${c.level}`].filter(Boolean).join(", ") : "";
  return (
    <main id="main" className="tyr">
      <Banner art="story" on="Hero" hero="Story" title={!d ? "Your story" : known ? `Story detected on ${d.character}` : `Nothing read for ${d.character} yet`} line={who || "Story progress is read from your own account, one character at a time."} />
      {known && <TopAd />}
      <div className="wrap tyr__next">
        {!d ? <Gate q={q} what="The game's seasons as a road, with the chapters we can detect on each of your characters." needs="characters" /> : <>
          <Notice />
          {d.characters.length > 1 && <div className="tyr__find tyr__find3"><CharacterPick list={d.characters} current={d.character} label="Character" line={(x) => `${x.name}, ${[x.race, x.profession, `level ${x.level}`].filter(Boolean).join(", ")}`} /></div>}
          {!known ? <p className="tyr__none">We have not read this character's story. That is not the same as it being empty. Story needs the characters and progression permissions on your key, and a full read.</p> : (
            <>
              <ul className="tyr__facts"><li><b>{d.steps_seen ?? 0}</b><span>story steps detected</span></li><li><b>{chapters}</b><span>chapters with a step detected</span></li><li><b>{started}</b><span>seasons with a step detected</span></li></ul>
              <div className="tyr__two">
                <ol className="tyr__road2" aria-label="Chapters by season">
                  {seasons.map((s, i) => (
                    <li key={s.name} id={`season-${i}`} className={s.steps_seen > 0 ? "is-on" : ""}>
                      <details open={s.steps_seen > 0 && (!s.steps_total || s.steps_seen < s.steps_total)}>
                        <summary><h2>{s.name}</h2><b>{s.steps_total ? `${s.steps_seen} / ${s.steps_total}` : `${s.steps_seen} steps seen`}</b></summary>
                        {s.branches && <p className="tyr__fine">This one branches, by race and by choices made when the character was created. The game does not say which branch was taken, so there is no honest total to show.</p>}
                        <ul>{s.stories.map((r) => <li key={r.id} className={r.steps_seen ? "is-on" : ""}><span>{r.name}{r.races.length > 0 && <small>{r.races.join(", ")} only</small>}</span><em>{s.steps_total && r.steps_total ? `${r.steps_seen} / ${r.steps_total}` : `${r.steps_seen} seen`}</em></li>)}</ul>
                      </details>
                      {!!s.steps_total && <div className="tyr__bar2"><i><u style={{ width: `${s.steps_seen / s.steps_total * 100}%` }} /></i></div>}
                    </li>
                  ))}
                </ol>
                <div>
                  <section className="tyr__sec"><h2>Seasons at a glance</h2><ul className="tyr__jump">{seasons.map((s, i) => <li key={s.name}><a href={`#season-${i}`}>{s.name}</a><span>{s.steps_total ? `${s.steps_seen} / ${s.steps_total}` : `${s.steps_seen} seen`}</span></li>)}</ul></section>
                  <section className="tyr__sec tyr__gap"><h2>Why it says "detected"</h2><p>{d.note}</p></section>
                  <RailAd />
                </div>
              </div>
            </>
          )}
        </>}
      </div>
    </main>
  );
}