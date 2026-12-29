"use client";
import { Gate, Notice, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Bar, Facts, Out, Pic, Weeks } from "./Bits";
import { Page } from "./Frame";
import { day, nf } from "./hero";
import type { Gw2AchievementGroup, Gw2Achievements, NearlyDone } from "./types";

/* A null total means the group has no honest one: what it holds can no longer be earned */
export const GroupRow = ({ g, open = false }: { g: Gw2AchievementGroup; open?: boolean }) => (
  <details className="grp" open={open}>
    <summary><Pic src={g.icon} n={44} /><div><b>{g.name ?? "Unnamed group"}</b>{!g.retired && <Bar a={g.done} b={g.total ?? 0} />}<small>{g.retired ? `Can no longer be earned. ${nf(g.done)} done, ` : ""}{nf(g.points)} {g.points === 1 ? "point" : "points"}, {g.categories.length} {g.categories.length === 1 ? "category" : "categories"}</small></div><em>{g.retired || g.total === null ? "" : `${nf(g.done)} / ${nf(g.total)}`}</em></summary>
    <ul>{g.categories.map((c) => <li key={c.id}><Pic src={c.icon} n={28} /><div><b>{c.name ?? "Unnamed category"}</b>{!g.retired && c.total !== null && <Bar a={c.done} b={c.total} />}</div><em>{g.retired || c.total === null ? `${c.done} done` : `${c.done} / ${c.total}`}</em></li>)}</ul>
  </details>
);

/* An achievement most of the way done: what is left of it in the game's own words, and what finishing pays */
export const Wins = ({ list, n = 5 }: { list: NearlyDone[]; n?: 4 | 5 }) => (
  <ul className={n === 4 ? "wins wins--4" : "wins"}>{list.map((w) => (
    <li key={w.id}><div className="wins__h"><Pic src={w.icon ?? "/gw2/achievements.webp"} n={48} /><div><b><Out w={w.wiki}>{w.name ?? "Unnamed achievement"}</Out></b>{w.requirement && <small>{w.requirement}</small>}</div></div>
      {w.steps_remaining.length > 0 && <ul className="todo">{w.steps_remaining.slice(0, 3).map((t) => <li key={t}>{t}</li>)}{w.steps_remaining.length > 3 && <li>and {w.steps_remaining.length - 3} more</li>}</ul>}
      <div className="brl"><span>{nf(w.current)} of {nf(w.max)}</span><em>{[w.points ? `+${w.points} AP` : null, w.mastery_region ? `+1 ${w.mastery_region} mastery` : null].filter(Boolean).join(", ")}</em><Bar a={w.current} b={w.max} /></div></li>
  ))}</ul>
);

export function Trophies() {
  const q = useGw2<Gw2Achievements>("/gw2/achievements"), a = q.data;
  const extra = a ? [a.points.daily !== null ? `${nf(a.points.daily)} daily` : null, a.points.monthly ? `${nf(a.points.monthly)} monthly` : null].filter(Boolean) : [];
  return (
    <Page art="achievements" on="Hero" hero="Achievements" ad={!!a} title={a ? `${nf(a.points.total)} achievement points` : "Your achievements"} line={`Every tier you have reached, repeatable achievements up to their cap${extra.length ? `, and the ${extra.join(" and ")} points the game counts on their own` : ""}. Guild Wars 2 publishes no total, so this is the sum.`}>
      {!a ? <Gate q={q} what="Your achievement points added up, the achievements closest to done, and how far you are in each of the game's groups." /> : <>
        <Notice />
        <div className="gw__g">
          <Facts list={[[nf(a.done), "achievements done, dailies aside"], [nf(a.nearly_done), "four fifths of the way or more"], [`+${a.recent.this_week}`, "finished this game week, between our reads"]]} />
          {a.points.repeats_uncapped > 0 && <p className="tyr__fine">{a.points.repeats_uncapped} repeatable {a.points.repeats_uncapped === 1 ? "achievement is" : "achievements are"} counted once, because we do not have the cap yet.</p>}
          <section className="pl" aria-labelledby="tyr-cl">
            <div className="pl__h"><h2 id="tyr-cl">Closest to done</h2><p>{a.nearly_done > a.closest.length ? `The ${a.closest.length} nearest of ${a.nearly_done} you are most of the way through` : "Nearest first"}</p></div>
            {a.closest.length === 0 ? <p>Nothing is close to finishing right now.</p> : <Wins list={a.closest} n={4} />}
          </section>
          <section className="pl c8" aria-labelledby="tyr-by"><h2 id="tyr-by">By group</h2><p className="tyr__fine">The game&apos;s own groups. Dailies are left out, and so are hidden achievements you have not found.</p>{a.groups.length === 0 ? <p>The game&apos;s catalogue has not been read yet.</p> : a.groups.map((g) => <GroupRow key={g.id} g={g} />)}</section>
          <div className="gw__col c4">
            <section className="pl"><h2>Weekly progress</h2><p className="tyr__fine">Achievements finished, by game week</p><Weeks what="Achievements" list={a.recent.weeks.map((w) => ({ starts_at: w.starts_at, n: w.count }))} />
              {a.recent.events.length > 0 && <ul className="ls ls--n">{a.recent.events.slice(0, 5).map((e) => <li key={`${e.id}${e.occurred_at}`}><div><b><Out w={e.wiki}>{e.name}</Out></b><small>{day(e.occurred_at)}</small></div><em>{e.points ? `+${e.points} AP` : ""}</em></li>)}</ul>}
              <p className="tyr__fine">The game keeps no date on an achievement, so this counts what changed between our reads.</p></section>
            <section className="pl"><h2>Titles within reach</h2>{a.titles === null ? <p>We have not read your titles. They need the unlocks permission and a full read.</p> : a.titles.length === 0 ? <p>No title is close right now.</p> : <ul className="ls ls--n">{a.titles.map((t) => <li key={t.title_id}><div><b>{t.title ?? "Unnamed title"}</b><small><Out w={t.wiki}>{t.achievement}</Out></small></div><em>{nf(t.current)} / {nf(t.max)}</em><Bar a={t.current} b={t.max} /></li>)}</ul>}</section>
            {a.guides.length > 0 && <section className="pl"><h2>Guides</h2><p className="tyr__lk">{a.guides.map((g) => <a key={g.href} href={g.href}>{g.title}</a>)}</p></section>}
          </div>
        </div>
        <RailAd />
      </>}
    </Page>
  );
}
