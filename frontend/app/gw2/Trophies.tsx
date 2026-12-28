"use client";
import { Gate, Notice, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { Banner } from "./Frame";
import { day, nf } from "./hero";
import type { Gw2AchievementGroup, Gw2Achievements, NearlyDone } from "./types";

/* A null total means the group has no honest one: what it holds can no longer be earned */
export const GroupRow = ({ g, open = false }: { g: Gw2AchievementGroup; open?: boolean }) => (
  <details className="tyr__gr" open={open}>
    <summary>{g.icon ? <img src={g.icon} alt="" width={44} height={44} loading="lazy" /> : <span />}<div><b>{g.name ?? "Unnamed group"}</b>{g.retired ? <small className="is-b">Can no longer be earned. {nf(g.done)} done.</small> : <i><u style={{ width: `${g.total ? g.done / g.total * 100 : 0}%` }} /></i>}<small>{nf(g.points)} {g.points === 1 ? "point" : "points"} earned, {g.categories.length} {g.categories.length === 1 ? "category" : "categories"}</small></div><em>{g.retired || g.total === null ? "" : `${nf(g.done)} / ${nf(g.total)}`}</em></summary>
    <ul>{g.categories.map((c) => <li key={c.id}>{c.icon ? <img src={c.icon} alt="" width={28} height={28} loading="lazy" /> : <span />}<div><b>{c.name ?? "Unnamed category"}</b>{!g.retired && <i><u style={{ width: `${c.total ? c.done / c.total * 100 : 0}%` }} /></i>}</div><em>{g.retired || c.total === null ? `${c.done} done` : `${c.done} / ${c.total}`}</em></li>)}</ul>
  </details>
);

/* An achievement most of the way done: what is left of it in the game's own words, and what finishing pays */
export const Wins = ({ list }: { list: NearlyDone[] }) => (
  <ul className="tyr__cl">{list.map((w) => (
    <li key={w.id}><div className="tyr__clh"><img src={w.icon ?? "/gw2/achievements.webp"} alt="" width={48} height={48} loading="lazy" /><div>{w.wiki ? <a href={w.wiki.url} target="_blank" rel="noopener noreferrer">{w.name ?? "Unnamed achievement"}</a> : <b>{w.name ?? "Unnamed achievement"}</b>}{w.requirement && <small>{w.requirement}</small>}</div></div>
      {w.steps_remaining.length > 0 && <ul className="tyr__left">{w.steps_remaining.slice(0, 3).map((t) => <li key={t}>{t}</li>)}{w.steps_remaining.length > 3 && <li>and {w.steps_remaining.length - 3} more</li>}</ul>}
      <div className="tyr__bar2"><i><u style={{ width: `${Math.min(100, w.current / Math.max(1, w.max) * 100)}%` }} /></i><span>{nf(w.current)} / {nf(w.max)}{w.points ? `, +${w.points} AP` : ""}{w.mastery_region ? `, +1 ${w.mastery_region} mastery` : ""}</span></div></li>
  ))}</ul>
);

export function Trophies() {
  const q = useGw2<Gw2Achievements>("/gw2/achievements"), a = q.data;
  const extra = a ? [a.points.daily !== null ? `${nf(a.points.daily)} daily` : null, a.points.monthly ? `${nf(a.points.monthly)} monthly` : null].filter(Boolean) : [], top = Math.max(1, ...(a?.recent.weeks ?? []).map((w) => w.count));
  return (
    <main id="main" className="tyr">
      <Banner art="achievements" on="Hero" hero="Achievements" title={a ? `${nf(a.points.total)} achievement points` : "Your achievements"} line={`Every tier you have reached, repeatable achievements up to their cap${extra.length ? `, and the ${extra.join(" and ")} points the game counts on their own` : ""}. Guild Wars 2 publishes no total, so this is the sum.`} />
      {a && <TopAd />}
      <div className="wrap tyr__next">
        {!a ? <Gate q={q} what="Your achievement points added up, the achievements closest to done, and how far you are in each of the game's groups." /> : (
          <>
            <Notice />
            <ul className="tyr__facts"><li><b>{nf(a.done)}</b><span>achievements done, dailies aside</span></li><li><b>{nf(a.nearly_done)}</b><span>four fifths of the way or more</span></li><li><b>+{a.recent.this_week}</b><span>finished this game week, between our reads</span></li></ul>
            {a.points.repeats_uncapped > 0 && <p className="tyr__fine">{a.points.repeats_uncapped} repeatable {a.points.repeats_uncapped === 1 ? "achievement is" : "achievements are"} counted once, because we do not have the cap yet.</p>}
            <section aria-labelledby="tyr-cl">
              <h2 id="tyr-cl" className="tyr__h">Closest to done</h2>
              <p className="tyr__fine">{a.nearly_done > a.closest.length ? `The ${a.closest.length} nearest of ${a.nearly_done} achievements you are most of the way through.` : "Achievements you are most of the way through, nearest first."}</p>
              {a.closest.length === 0 ? <p className="tyr__none">Nothing is close to finishing right now.</p> : <Wins list={a.closest} />}
            </section>
            <div className="tyr__two">
              <section aria-labelledby="tyr-by"><h2 id="tyr-by" className="tyr__h">By group</h2><p className="tyr__fine">The game's own groups and categories. Dailies are left out, and so are hidden achievements you have not found.</p>{a.groups.length === 0 ? <p className="tyr__none">The game's catalogue has not been read yet.</p> : <div className="tyr__grs">{a.groups.map((g) => <GroupRow key={g.id} g={g} />)}</div>}</section>
              <div>
                <section className="tyr__sec"><h2>Weekly progress</h2><p className="tyr__sub">Achievements finished, by game week</p><ul className="tyr__wk" aria-label={`Achievements per week: ${a.recent.weeks.map((w) => w.count).join(", ")}`}>{a.recent.weeks.map((w) => <li key={w.starts_at} title={`Week of ${day(w.starts_at)}`} style={{ ["--h" as string]: `${Math.round(w.count / top * 90) + 4}px` }}><b>{w.count}</b></li>)}</ul>
                  {a.recent.events.length > 0 && <ul className="tyr__ex">{a.recent.events.slice(0, 5).map((e) => <li key={`${e.id}${e.occurred_at}`}><b>{e.name}</b><small>{day(e.occurred_at)}{e.points ? `, +${e.points} AP` : ""}</small></li>)}</ul>}
                  <p className="tyr__fine">The game keeps no date on an achievement, so this counts what changed between our reads.</p></section>
                <section className="tyr__sec tyr__gap"><h2>Titles within reach</h2>{a.titles === null ? <p>We have not read your titles. They need the unlocks permission and a full read.</p> : a.titles.length === 0 ? <p>No title is close right now.</p> : <ul className="tyr__pr">{a.titles.map((t) => <li key={t.title_id}><span>{t.title ?? "Unnamed title"}<small>{t.achievement}</small></span><b>{nf(t.current)} / {nf(t.max)}</b><i><u style={{ width: `${Math.min(100, t.current / Math.max(1, t.max) * 100)}%` }} /></i></li>)}</ul>}</section>
                {a.guides.length > 0 && <section className="tyr__sec tyr__gap"><h2>Guides</h2><p className="tyr__lk">{a.guides.map((g) => <a key={g.href} href={g.href}>{g.title}</a>)}</p></section>}
                <RailAd />
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}