"use client";
import { useEffect, useMemo, useState } from "react";
import { useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import type { AchFile, AchRow } from "./hero";

const nf = (n: number) => n.toLocaleString("en-GB");
const wiki = (n: string) => `https://wiki.guildwars2.com/index.php?title=Special%3ASearch&search=${encodeURIComponent(n)}&go=Go`;

/* The sample's progress: fixed, so the same page shows the same numbers every time */
export function sampleRows(f: AchFile): AchRow[] {
  return f.groups.flatMap((g) => g.cats.flatMap((c) => c.ids.map((id): AchRow => { const t = (f.tiers[id] ?? []).filter(Array.isArray) as number[][], max = t.at(-1)?.[0] ?? 1, n = (id * 37) % 100; return n < 46 ? { id, current: max, max, done: true } : n < 72 ? { id, current: Math.floor(max * (n - 46) / 26), max, done: false } : { id, done: false }; })));
}

export function useAch() {
  const { snap } = useAccount();
  const [f, setF] = useState<AchFile | null>(null);
  useEffect(() => { let live = true; fetch("/gw2/ach.json").then((r) => r.json()).then((x) => { if (live) setF(x); }).catch(() => {}); return () => { live = false; }; }, []);
  const rows = useMemo(() => f ? snap.ach ?? sampleRows(f) : null, [f, snap.ach]);
  return { f, rows };
}

export function count(f: AchFile, rows: AchRow[]) {
  const by = new Map(rows.map((r) => [r.id, r])), hidden = new Set(f.hidden);
  const earned = (r?: AchRow) => {
    if (!r) return 0;
    const raw = f.tiers[r.id] ?? [], t = raw.filter(Array.isArray) as number[][], cap = raw.find((x) => typeof x === "number") as number | undefined;
    const once = t.filter(([c]) => (r.current ?? 0) >= c).reduce((n, [, p]) => n + p, 0), all = t.reduce((n, [, p]) => n + p, 0), extra = (r.repeated ?? 0) * all;
    return once + (cap !== undefined ? Math.min(extra, cap) : extra);
  };
  const groups = f.groups.map((g) => {
    const cats = g.cats.map((c) => { const seen = c.ids.filter((i) => !hidden.has(i) || by.get(i)?.done), done = seen.filter((i) => by.get(i)?.done).length; return { ...c, done, total: seen.length, points: c.ids.reduce((n, i) => n + earned(by.get(i)), 0) }; });
    return { ...g, cats, done: cats.reduce((n, c) => n + c.done, 0), total: cats.reduce((n, c) => n + c.total, 0), points: cats.reduce((n, c) => n + c.points, 0) };
  });
  return { groups, points: rows.reduce((n, r) => n + earned(r), 0), done: rows.filter((r) => r.done).length };
}

export type Group = ReturnType<typeof count>["groups"][number];
export const GroupRow = ({ g, open = false }: { g: Group; open?: boolean }) => (
  <details className="tyr__gr" open={open}>
    <summary>{g.icon ? <img src={g.icon} alt="" width={44} height={44} loading="lazy" /> : <span />}<div><b>{g.name}</b>{g.retired ? <small className="is-b">Can no longer be earned. {nf(g.done)} done.</small> : <i><u style={{ width: `${g.total ? g.done / g.total * 100 : 0}%` }} /></i>}<small>{nf(g.points)} points earned, {g.cats.length} {g.cats.length === 1 ? "category" : "categories"}</small></div><em>{g.retired ? "" : `${nf(g.done)} / ${nf(g.total)}`}</em></summary>
    <ul>{g.cats.map((c) => <li key={c.id}>{c.icon ? <img src={c.icon} alt="" width={28} height={28} loading="lazy" /> : <span />}<div><b>{c.name}</b>{!g.retired && <i><u style={{ width: `${c.total ? c.done / c.total * 100 : 0}%` }} /></i>}</div><em>{g.retired ? `${c.done} done` : `${c.done} / ${c.total}`}</em></li>)}</ul>
  </details>
);

export function Trophies() {
  const { snap } = useAccount(), { f, rows } = useAch(), h = snap.hero;
  const c = useMemo(() => f && rows ? count(f, rows) : null, [f, rows]);
  const titles = useMemo(() => {
    if (!f || !rows) return null;
    const by = new Map(rows.map((r) => [r.id, r])), mine = new Set(h?.titles ?? []);
    return f.titles.flatMap((t) => { const r = by.get(t.ach); return r && !r.done && (r.max ?? 0) > 0 && (r.current ?? 0) > 0 && !mine.has(t.id) ? [{ ...t, current: r.current!, max: r.max! }] : []; }).sort((a, b) => b.current / b.max - a.current / a.max).slice(0, 6);
  }, [f, rows, h]);
  const total = (c?.points ?? 0) + (h?.dailyAp ?? 0) + (h?.monthlyAp ?? 0), extra = [h?.dailyAp != null ? `${nf(h.dailyAp)} daily` : null, h?.monthlyAp ? `${nf(h.monthlyAp)} monthly` : null].filter(Boolean);
  const closest = snap.nearly.slice(0, 6);
  return (
    <main id="main" className="tyr">
      <Banner art="achievements" on="Hero" hero="Achievements" title={c ? `${nf(total)} achievement points` : "Your achievements"} line={`Every tier you have reached, repeatable achievements up to their cap${extra.length ? `, and the ${extra.join(" and ")} points the game counts on their own` : ""}. Guild Wars 2 publishes no total, so this is the sum.`} />
      <div className="wrap tyr__next">
        <SampleNote />
        {!c ? <p className="tyr__none" role="status">Reading the catalogue</p> : (
          <>
            <ul className="tyr__facts"><li><b>{nf(c.done)}</b><span>achievements done, dailies aside</span></li><li><b>{snap.nearly.length}</b><span>four fifths of the way or more</span></li>{h?.weeks && <li><b>+{h.weeks.at(-1)?.[1] ?? 0}</b><span>finished this game week</span></li>}</ul>
            <section aria-labelledby="tyr-cl">
              <h2 id="tyr-cl" className="tyr__h">Closest to done</h2>
              <p className="tyr__fine">{snap.nearly.length > closest.length ? `The ${closest.length} nearest of ${snap.nearly.length} achievements you are most of the way through.` : "Achievements you are most of the way through, nearest first."}</p>
              {closest.length === 0 ? <p className="tyr__none">Nothing is close to finishing right now.</p> : (
                <ul className="tyr__cl">{closest.map((w) => { const left = (w.steps ?? []).filter((t, i) => t && !w.done.includes(i)); return (
                  <li key={w.id}><div className="tyr__clh"><img src={w.icon ?? "/gw2/achievements.webp"} alt="" width={48} height={48} loading="lazy" /><div><a href={wiki(w.name)} target="_blank" rel="noopener noreferrer">{w.name}</a>{w.requirement && <small>{w.requirement}</small>}</div></div>
                    {left.length > 0 && <ul className="tyr__left">{left.slice(0, 3).map((t) => <li key={t}>{t}</li>)}{left.length > 3 && <li>and {left.length - 3} more</li>}</ul>}
                    <div className="tyr__bar2"><i><u style={{ width: `${w.current / w.max * 100}%` }} /></i><span>{nf(w.current)} / {nf(w.max)}{w.points ? `, +${w.points} AP` : ""}{w.region ? `, +1 ${w.region} mastery` : ""}</span></div></li>
                ); })}</ul>
              )}
            </section>
            <div className="tyr__two">
              <section aria-labelledby="tyr-by"><h2 id="tyr-by" className="tyr__h">By group</h2><p className="tyr__fine">The game's own groups and categories. Dailies are left out, and so are hidden achievements you have not found.</p><div className="tyr__grs">{c.groups.map((g) => <GroupRow key={g.id} g={g} />)}</div></section>
              <div>
                <section className="tyr__sec"><h2>Weekly progress</h2>{h?.weeks ? <><p className="tyr__sub">Achievements finished, by game week</p><ul className="tyr__wk" aria-label={`Achievements per week: ${h.weeks.map((w) => w[1]).join(", ")}`}>{h.weeks.map((w, i) => <li key={i} style={{ ["--h" as string]: `${w[1] * 10 + 4}px` }}><b>{w[1]}</b></li>)}</ul></> : <p>The game keeps no date on an achievement. The live tool counts these between its own reads, so a key alone cannot show them.</p>}</section>
                <section className="tyr__sec tyr__gap"><h2>Titles within reach</h2>{titles === null ? <p role="status">Reading the catalogue</p> : titles.length === 0 ? <p>No title is close right now.</p> : <ul className="tyr__pr">{titles.map((t) => <li key={t.id}><span>{t.name}<small>{t.achName}</small></span><b>{nf(t.current)} / {nf(t.max)}</b><i><u style={{ width: `${t.current / t.max * 100}%` }} /></i></li>)}</ul>}</section>
                <section className="tyr__sec tyr__gap"><h2>Guides</h2><p className="tyr__lk"><a href="/gw2/achievements/easy-wins">Finding achievements you are one step from finishing</a></p></section>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
