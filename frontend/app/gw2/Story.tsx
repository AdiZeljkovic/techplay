"use client";
import { CharacterPick, Gate, Notice, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Bar, Facts } from "./Bits";
import { Page } from "./Frame";
import type { Gw2Story, Gw2StorySeason } from "./types";

const seen = (s: Gw2StorySeason) => s.steps_total ? `${s.steps_seen} / ${s.steps_total}` : s.steps_seen ? `${s.steps_seen} seen` : "None seen";

/* The saga season by season, per character and always "detected". A season that branches has no denominator: 49 of 137 would read as a third done for someone who may have finished. */
export function Story() {
  const q = useGw2<Gw2Story>("/gw2/story", { keep: true }), d = q.data, c = d?.characters.find((x) => x.name === d.character), known = !!d?.known;
  const seasons = (d?.seasons ?? []).filter((s) => s.stories.length), chapters = seasons.reduce((n, s) => n + s.stories.filter((r) => r.steps_seen > 0).length, 0), started = seasons.filter((s) => s.steps_seen > 0).length;
  const who = c ? [c.race, c.profession, `level ${c.level}`].filter(Boolean).join(", ") : "";
  return (
    <Page art="story" on="Hero" hero="Story" ad={known} title={!d ? "Your story" : known ? `Story detected on ${d.character}` : `Nothing read for ${d.character} yet`} line={who || "Story progress is read from your own account, one character at a time."}
      side={d && d.characters.length > 1 && <div className="gw__set"><CharacterPick list={d.characters} current={d.character} label="Character" line={(x) => `${x.name}, ${[x.race, x.profession, `level ${x.level}`].filter(Boolean).join(", ")}`} /></div>}>
      {!d ? <Gate q={q} what="The game's seasons in order, with the chapters we can detect on each of your characters." needs="characters" /> : <>
        <Notice />
        {!known ? <section className="pl"><p>We have not read this character&apos;s story. That is not the same as it being empty. Story needs the characters and progression permissions on your key, and a full read.</p></section> : (
          <div className="gw__g">
            <Facts list={[[d.steps_seen ?? 0, "story steps detected"], [chapters, "chapters with a step detected"], [started, "seasons with a step detected"]]} />
            <section className="pl" aria-label="Chapters by season">
              {seasons.map((s) => (
                <details key={s.name} className="grp grp--n" open={s.steps_seen > 0 && !!s.steps_total && s.steps_seen < s.steps_total}>
                  <summary><div><b>{s.name}</b>{!!s.steps_total && <Bar a={s.steps_seen} b={s.steps_total} />}</div><em>{seen(s)}</em></summary>
                  {s.branches && <p className="tyr__fine">This one branches, by race and by choices made when the character was created. The game does not say which branch was taken, so there is no honest total to show.</p>}
                  <ul>{s.stories.map((r) => <li key={r.id} className={r.steps_seen ? "is-on" : ""}><div><b>{r.name}</b>{r.races.length > 0 && <small>{r.races.join(", ")} only</small>}</div><em>{s.steps_total && r.steps_total ? `${r.steps_seen} / ${r.steps_total}` : r.steps_seen ? `${r.steps_seen} seen` : ""}</em></li>)}</ul>
                </details>
              ))}
            </section>
            <section className="pl"><h2>Why it says “detected”</h2><p>{d.note}</p></section>
          </div>
        )}
        {known && <RailAd />}
      </>}
    </Page>
  );
}
