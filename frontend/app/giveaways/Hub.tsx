"use client";
import { useState } from "react";
import { useSession } from "@/components/Session";
import { FACETS, LABEL, money, type Gv, type Hub as H } from "@/lib/giveaways";
import { Crate } from "./Crate";
import { Card, Clock, Disc, HoldBtn, nf, useHold } from "./parts";
import { Remind } from "./Remind";

type Tab = "active" | "all" | "ended";
const field = (g: Gv, k: string) => (k === "prize_type" ? g.prizeType : k === "entry_type" ? g.entryType : k === "platform" ? g.platform : g.region);

/* The list of giveaways with the crate up top. The crate holds the one ending soonest; hold it to look inside.
   With nothing running it is locked, and holding it opens an empty crate. */
export function Hub({ hub, list }: { hub: H; list: Gv[] }) {
  const { user } = useSession(), member = user === "member";
  const running = list.filter((g) => g.active).sort((a, b) => Date.parse(a.ends) - Date.parse(b.ends));
  const top = running[0] ?? null;
  const [tab, setTab] = useState<Tab>("active"), [pick, setPick] = useState<Record<string, string>>({}), [open, setOpen] = useState(false);
  const { charge, pct, bind } = useHold(() => setOpen(true), !open);
  const shown = list.filter((g) => (tab === "active" ? !g.ended : tab === "ended" ? g.ended : true) && FACETS.every(([k]) => !pick[k] || field(g, k) === pick[k]));
  const count = { active: list.filter((g) => !g.ended).length, all: list.length, ended: list.filter((g) => g.ended).length };
  const goal = top?.goal ? Math.min(100, Math.round((top.entries / top.goal) * 100)) : 0;
  const s = hub.stats;

  return (
    <main id="main" className={`gh${open ? " is-open" : ""}`}>
      <section className="gh__hero" aria-labelledby="h-gh">
        <Crate charge={charge} open={open} full={!!top} prize={top?.prizeImage} />
        <div className="wrap gh__in">
          <nav className="crumbs" aria-label="Breadcrumb"><a href="/">TechPlay</a><span>Giveaways</span></nav>
          <div className="gh__txt">
            <h1 id="h-gh">Giveaways</h1>
            <p className="gh__dek">Win gaming prizes, collector rewards and exclusive keys.{hub.sample && <span className="gvp is-sample">Sample giveaways, not real</span>}</p>
            <dl className="gh__st">
              <div><dt>Active</dt><dd>{nf(s.active)}</dd></div>
              <div><dt>In prizes</dt><dd>{s.prize_value > 0 ? money(s.prize_value) : "—"}</dd></div>
              <div><dt>Winners</dt><dd>{nf(s.winners)}</dd></div>
              <div><dt>Taking part</dt><dd>{nf(s.participants)}</dd></div>
            </dl>

            {top ? (
              <div className="gh__ft">
                <p className="gd__eb">{open ? "Inside the crate" : "Ends soonest"}</p>
                <a className="gh__ftt" href={`/giveaway/${top.slug}`}>{top.title}</a>
                <p className="gd__prize"><b>{top.prize}</b>{top.value > 0 && <span>{money(top.value)} value</span>}</p>
                <Clock to={top.ends} label="Entries close in" />
                <div className="gd__run"><span><b>{nf(top.entries)}</b> taking part</span>{top.goal > 0 && <span className="gd__goal" role="progressbar" aria-valuenow={goal} aria-valuemin={0} aria-valuemax={100} aria-label="Entries towards the goal"><i style={{ width: `${goal}%` }} /><small>Goal {nf(top.goal)}</small></span>}</div>
                <div className="gd__cta"><a className="pill" href={`/giveaway/${top.slug}`}>Enter giveaway<Disc /></a>{open ? <button type="button" className="lnk" onClick={() => setOpen(false)}>Close the lid</button> : <HoldBtn pct={pct} bind={bind} idle="Hold to look inside" />}</div>
              </div>
            ) : (
              <div className="gh__ft">
                <p className="gd__eb">{open ? "The crate is open" : "The next drop"}</p>
                <p className="gh__ftt">{open ? "Empty. For now." : "No giveaways running right now"}</p>
                <p className="gd__say">When the next one opens, it lands here first.</p>
                <div className="gd__cta"><Remind />{open ? <button type="button" className="lnk" onClick={() => setOpen(false)}>Shut the crate</button> : <HoldBtn pct={pct} bind={bind} idle="Hold to open" />}</div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="wrap gh__body">
        <div className="gh__main">
          <div className="gh__bar">
            <div className="gh__tabs" role="tablist" aria-label="Show">
              {(["active", "all", "ended"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t === "active" ? "Active" : t === "all" ? "All" : "Ended"}<small>{count[t]}</small></button>)}
            </div>
            <div className="gh__fx">
              {FACETS.filter(([k]) => (hub.facets[k] ?? []).length > 0).map(([k, l]) => (
                <label key={k} className={pick[k] ? "is-on" : ""}><span className="sr">{l}</span>
                  <select value={pick[k] ?? ""} onChange={(e) => setPick((p) => ({ ...p, [k]: e.target.value }))}>
                    <option value="">{l}: any</option>
                    {hub.facets[k].map((f) => <option key={f.value} value={f.value}>{f.label ?? LABEL[k][f.value]} ({f.count})</option>)}
                  </select>
                </label>
              ))}
            </div>
          </div>

          {shown.length > 0 ? <ul className="gvk__g">{shown.map((g) => <Card key={g.slug} g={g} />)}</ul> : (
            <div className="gh__0">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="9" width="17" height="11" rx="1.5" /><path d="M2.5 9h19V6.5h-19ZM12 6.5V20M12 6.5C10 2.5 6 3.5 7.5 6.5M12 6.5c2-4 6-3 4.5 0" /></svg>
              <b>{tab === "ended" ? "No past giveaways yet" : Object.keys(pick).some((k) => pick[k]) ? "Nothing matches those filters" : "No giveaways running right now"}</b>
              <span>{tab === "ended" ? "Finished giveaways and their winners collect here." : "When the next one opens it lands here first."}</span>
              {tab === "active" && count.ended > 0 && <button type="button" className="gh__0b" onClick={() => setTab("ended")}>See past giveaways</button>}
              {Object.keys(pick).some((k) => pick[k]) && <button type="button" className="gh__0b" onClick={() => setPick({})}>Clear filters</button>}
            </div>
          )}
        </div>

        <aside className="gh__rail">
          <section className="gvr" aria-labelledby="h-how">
            <h2 id="h-how">How it works</h2>
            <ol className="gvr__how">
              <li><b>Find one you want</b><span>Pick a prize from what is running.</span></li>
              <li><b>Earn points</b><span>Enter with one click, then do tasks. Every point is a ticket in the draw.</span></li>
              <li><b>Open the crate</b><span>When entries close, a winner is drawn at random, weighted by points. The winner opens the crate.</span></li>
            </ol>
          </section>
          <section className="gvr" aria-labelledby="h-rw">
            <h2 id="h-rw">Recent winners</h2>
            {hub.winners.length ? <ul className="gvr__w">{hub.winners.map((w) => <li key={w.slug}><img src={w.winner.avatar} alt="" referrerPolicy="no-referrer" /><span><b>{w.winner.username}</b><a href={`/giveaway/${w.slug}`}>{w.prize}</a></span></li>)}</ul>
              : <p className="gvr__0">No draws have been settled yet. The first winner shows up here.</p>}
          </section>
          <section className="gvr" aria-labelledby="h-ye">
            <h2 id="h-ye">Your entries</h2>
            {!member ? <p className="gvr__0"><a href="/login?redirect=/giveaways">Sign in</a> to keep track of what you have entered.</p>
              : hub.sample ? <dl className="gvr__me"><div><dt>Total</dt><dd>4</dd></div><div><dt>Active</dt><dd>2</dd></div><div><dt>Won</dt><dd>0</dd></div><div><dt>Ended</dt><dd>2</dd></div></dl>
              : <p className="gvr__0">Giveaways you enter show up here, with how many are still running and any you won.</p>}
          </section>
          {hub.sample && <p className="gvr__fine">Sample: these giveaways, numbers and winners are made up to show the page. <a href="/giveaways">See the real state</a>.</p>}
        </aside>
      </div>
    </main>
  );
}
