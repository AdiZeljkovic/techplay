"use client";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { ME } from "@/app/community/rules";
import { Crate } from "@/app/giveaways/Crate";
import { Card, Clock, Disc, HoldBtn, nf, useHold } from "@/app/giveaways/parts";
import { STREAK, facts, money, type Gv, type Task } from "@/lib/giveaways";

type View = "live" | "soon" | "closed" | "won" | "lost";
const SAMPLE_VIEWS: [View, string][] = [["live", "Live"], ["closed", "Entries closed"], ["won", "You won"], ["lost", "Someone else won"]];

/* Each task type as production words it (GiveawayTask types, the detail page's TASK_KINDS) */
const KIND: Record<string, { cta: string; d: string; icon: React.ReactNode }> = {
  discord_join: { cta: "Join", d: "Join the server, then come back.", icon: <Icon n="discord" /> },
  youtube_subscribe: { cta: "Subscribe", d: "Subscribe to the channel.", icon: <svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="4" /><path d="m10.5 9.5 4 2.5-4 2.5Z" fill="currentColor" /></svg> },
  instagram_follow: { cta: "Follow", d: "Follow the account.", icon: <svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.9" cy="7.1" r=".9" fill="currentColor" /></svg> },
  twitter_follow: { cta: "Follow", d: "Follow the account on X.", icon: <svg viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19" /></svg> },
  twitter_retweet: { cta: "Repost", d: "Repost the giveaway on X.", icon: <svg viewBox="0 0 24 24"><path d="M7 7h10v5M17 17H7v-5M14 4l3 3-3 3M10 20l-3-3 3-3" /></svg> },
  facebook_like: { cta: "Like", d: "Like the page.", icon: <svg viewBox="0 0 24 24"><path d="M14 8h2.5V4.5H14A3.5 3.5 0 0 0 10.5 8v2.5H8V14h2.5v6H14v-6h2.5l.5-3.5h-3V8.5c0-.3.2-.5.5-.5Z" /></svg> },
  facebook_share: { cta: "Share", d: "Share it on Facebook.", icon: <Icon n="share" /> },
  share_giveaway: { cta: "Share", d: "Send it to people who would want it.", icon: <Icon n="share" /> },
  visit_url: { cta: "Visit", d: "Open the page.", icon: <svg viewBox="0 0 24 24"><path d="M10 14 20 4M14 4h6v6M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg> },
  daily_visit: { cta: "Check in", d: "Once a day, every day it runs.", icon: <Icon n="cal" /> },
  referral: { cta: "Get your link", d: "Points for every friend who enters through your link.", icon: <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 19.5c1-3.2 3.6-4.8 6.5-4.8s5.5 1.6 6.5 4.8M17 8v6M14 11h6" /></svg> },
  custom: { cta: "Do it", d: "", icon: <svg viewBox="0 0 24 24"><path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6Z" /></svg> },
};
const kind = (t: Task) => KIND[t.type] ?? KIND.custom;
const NETS = ["WhatsApp", "Viber", "Telegram", "Facebook", "X"];

/* One giveaway, the whole road on one page: the crate holding the prize up top, then enter, earn points, and the draw.
   The crate opens only for the winner. A sample shows every state through the switch under the header; a real one shows its own. */
export function Drop({ g, more }: { g: Gv; more: Gv[] }) {
  const { user } = useSession(), member = user === "member";
  const real: View = g.active ? "live" : !g.ended ? "soon" : !g.winner ? "closed" : g.winner.username.toLowerCase() === ME.toLowerCase() ? "won" : "lost";
  const [view, setView] = useState<View>(real);
  const [entered, setEntered] = useState(false), [done, setDone] = useState<number[]>([]);
  const [streak, setStreak] = useState(2), [bonus, setBonus] = useState(0), [claimed, setClaimed] = useState(false);
  const [sharing, setSharing] = useState<number | null>(null), [copied, setCopied] = useState(false), [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const invite = useRef<HTMLElement>(null);
  /* A sample has no winner of its own, so "Someone else won" borrows one from the Social Hub's made-up cast */
  const winner = g.winner ?? (g.sample ? { username: "Kilo", avatar: "/social/kilo.webp" } : null);

  /* The sample's later states show an entry that already did its tasks */
  useEffect(() => {
    setOpen(false);
    if (!g.sample) return;
    if (view === "live") { setEntered(false); setDone([]); setStreak(2); setBonus(0); setClaimed(false); }
    else { setEntered(true); setDone(g.tasks.filter((t) => t.type !== "referral").map((t) => t.id)); setStreak(7); setBonus(15); setClaimed(true); }
  }, [view, g.sample, g.tasks]);

  const points = Math.min(100, g.tasks.filter((t) => done.includes(t.id)).reduce((a, t) => a + t.points, 0) + bonus);
  const chance = points > 0 ? (points / (g.pool + points)) * 100 : 0;
  const ends = g.ends, live = view === "live";
  const { charge, pct, bind } = useHold(() => setOpen(true), view === "won" && !open);
  const left = g.tasks.filter((t) => t.type !== "referral" && !done.includes(t.id)), still = left.reduce((a, t) => a + t.points, 0);
  const next = STREAK.find(([d]) => d > streak) ?? STREAK[STREAK.length - 1];
  const prev = [...STREAK].reverse().find(([d]) => d <= streak)?.[0] ?? 0;
  const goal = g.goal ? Math.min(100, Math.round((g.entries / g.goal) * 100)) : 0;
  const code = "K7Q2X9MB", link = `https://techplay.gg/giveaway/${g.slug}?ref=${code}`;
  const say = (t: string) => { setNote(t); window.setTimeout(() => setNote(""), 3200); };

  const complete = (t: Task) => {
    if (!entered || !live) return;
    if (t.type === "referral") { invite.current?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (t.type === "share_giveaway" || t.type === "facebook_share" || t.type === "twitter_retweet") { setSharing(sharing === t.id ? null : t.id); return; }
    if (!g.sample && t.url) window.open(t.url, "_blank", "noopener");
    setDone((d) => [...d, t.id]);
    say(`Task done, +${t.points} ${t.points === 1 ? "point" : "points"}${g.sample ? ". Sample: nothing was opened or sent." : ""}`);
  };
  const shared = (t: Task, net: string) => { setSharing(null); setDone((d) => [...d, t.id]); say(`Shared to ${net}, +${t.points} points${g.sample ? ". Sample: nothing was posted." : ""}`); };
  const claim = () => { const s = streak + 1, hit = STREAK.find(([d]) => d === s); setStreak(s); setClaimed(true); if (hit) setBonus((b) => b + hit[1]); say(hit ? `Day ${s} streak, +${hit[1]} bonus points` : `Day ${s} of your streak. The next bonus is on day ${next[0]}.`); };
  const copy = async () => { try { await navigator.clipboard.writeText(link); } catch { /* blocked */ } setCopied(true); window.setTimeout(() => setCopied(false), 2000); };

  const pill = view === "live" ? <span className="gvp is-live">Live now</span> : view === "soon" ? <span className="gvp">Opens soon</span> : view === "closed" ? <span className="gvp">Entries closed</span> : <span className="gvp is-won">Winner drawn</span>;

  return (
    <main id="main" className={`gd is-${view}${open ? " is-open" : ""}`}>
      <section className="gd__hero" aria-labelledby="h-gd">
        <Crate charge={charge} open={open} full prize={g.prizeImage} />
        <div className="wrap gd__in">
          <nav className="crumbs" aria-label="Breadcrumb"><a href="/">TechPlay</a><a href={g.sample ? "/giveaways?sample=1" : "/giveaways"}>Giveaways</a><span>{g.title}</span></nav>
          <div className="gd__txt">
            <p className="gd__tags">{pill}{g.sample && <span className="gvp is-sample">Sample, not a real giveaway</span>}</p>
            <h1 id="h-gd">{g.title}</h1>
            <p className="gd__prize"><b>{g.prize}</b>{g.value > 0 && <span>{money(g.value)} value</span>}</p>

            {view === "live" && <>
              <Clock to={ends} label="Entries close in" />
              <div className="gd__run">
                <span><b>{nf(g.entries + (entered ? 1 : 0))}</b> taking part</span>
                {g.goal > 0 && <span className="gd__goal" role="progressbar" aria-valuenow={goal} aria-valuemin={0} aria-valuemax={100} aria-label="Entries towards the goal"><i style={{ width: `${goal}%` }} /><small>Goal {nf(g.goal)}</small></span>}
              </div>
              <div className="gd__cta">
                {!member ? <><a className="pill" href={`/login?redirect=/giveaway/${g.slug}`}>Sign in to enter<Disc /></a><a className="lnk" href="/register">Create a free account</a></>
                  : !entered ? <><button type="button" className="pill" onClick={() => { setEntered(true); say("You are in. Now earn points: each one is a ticket."); }}>Enter giveaway<Disc /></button><span className="gd__hint">Free, one click</span></>
                  : <><a className="pill" href="#earn">Earn points<Disc /></a><span className="gd__in-ok"><Icon n="check" />You are in{points > 0 ? `, ${points} ${points === 1 ? "point" : "points"}` : ""}</span></>}
              </div>
              <p className="gd__tease">Win it, and this crate opens for you.</p>
            </>}

            {view === "soon" && <><Clock to={g.starts} label="Opens in" /><p className="gd__say">Entries open when the clock runs out. Every point you earn then is a ticket in the draw.</p></>}

            {view === "closed" && <p className="gd__say">Entries are closed. The team draws the winner next, at random and weighted by points. The name shows up here, and the winner gets a notification.{entered && <><br /><b>Your entry: {points} points, a {chance.toFixed(1)}% chance.</b></>}</p>}

            {view === "won" && (open ? (
              <div className="gd__won" role="status">
                <p className="gd__eb">It is yours</p>
                <p className="gd__big">{g.prize}</p>
                <p className="gd__say">We will contact you about claiming it. It is waiting in your notifications too.</p>
                <div className="gd__cta"><a className="pill" href={`/profile/${ME}?as=member`}>See it on your profile<Disc /></a><button type="button" className="lnk" onClick={() => setOpen(false)}>Close the crate</button></div>
              </div>
            ) : <>
              <p className="gd__eb">The draw is done, and it picked you</p>
              <p className="gd__say">Out of {nf(g.entries)} entries, your {points} points came up. The crate is yours to open.</p>
              <div className="gd__cta"><HoldBtn pct={pct} bind={bind} idle="Hold to open your crate" /></div>
            </>)}

            {view === "lost" && winner && <>
              <div className="gd__wn">
                <img src={winner.avatar} alt="" referrerPolicy="no-referrer" />
                <span><small>Drawn at random</small><b>{winner.username} won</b></span>
              </div>
              <p className="gd__say">{entered ? <>Your {points} points were a {chance.toFixed(1)}% chance. Not this time; the next crate is already waiting.</> : "Congratulations to them. The next crate is already waiting."}</p>
              {more.length > 0 && <div className="gd__cta"><a className="pill" href={`/giveaway/${more[0].slug}`}>Next giveaway<Disc /></a></div>}
            </>}
          </div>
        </div>
      </section>

      {g.sample && (
        <div className="wrap"><div className="gd__sw" role="group" aria-label="Sample: see the giveaway as">
          <span>See the sample as</span>
          {SAMPLE_VIEWS.map(([v, l]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{l}</button>)}
          {!member && <small>Switch to Member in the preview bar to enter and do tasks.</small>}
        </div></div>
      )}

      <div className="wrap gd__body">
        <div className="gd__main">
          <section id="earn" className="gd__sec" aria-labelledby="h-earn">
            <div className="gd__hd">
              <h2 id="h-earn">Earn points</h2>
              {entered && <p>{done.filter((id) => g.tasks.some((t) => t.id === id && t.type !== "referral")).length} of {g.tasks.filter((t) => t.type !== "referral").length} done{still > 0 && live ? `, ${still} points still up for grabs` : ""}</p>}
            </div>
            <p className="gd__lede">Every point is one more ticket in the draw. {live && !entered ? "Enter first, then the tasks open." : "You need at least one point to be drawn."}</p>
            <ul className={`gvt${!entered || !live ? " is-locked" : ""}`}>
              {[...g.tasks].sort((a, b) => Number(b.required) - Number(a.required)).map((t) => {
                const k = kind(t), ok = done.includes(t.id), dayDone = t.daily && ok;
                return (
                  <li key={t.id} className={ok ? "is-done" : ""}>
                    <span className="gvt__ic" aria-hidden="true">{k.icon}</span>
                    <span className="gvt__b">
                      <b>{t.title}</b>
                      <small>{t.description || k.d}</small>
                      {(t.required || t.daily) && <span className="gvt__tags">{t.required && <em>Required</em>}{t.daily && <em>Daily</em>}</span>}
                    </span>
                    <span className="gvt__pt"><b>+{t.points}</b><small>{t.type === "referral" ? "per friend" : t.points === 1 ? "point" : "points"}</small></span>
                    {ok ? <span className="gvt__ok"><Icon n="check" />{dayDone ? "Back tomorrow" : "Done"}</span>
                      : <button type="button" className="gvt__go" disabled={!entered || !live} onClick={() => complete(t)} aria-expanded={sharing === t.id ? true : undefined}>{k.cta}</button>}
                    {sharing === t.id && (
                      <span className="gvt__share" role="group" aria-label="Share to">{NETS.map((n) => <button key={n} type="button" onClick={() => shared(t, n)}>{n}</button>)}<button type="button" onClick={() => { void copy(); shared(t, "a copied link"); }}>Copy link</button></span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="gd__note" role="status" aria-live="polite">{note}</p>
          </section>

          {g.tiers.length > 0 && (
            <section className="gd__sec" aria-labelledby="h-tiers">
              <div className="gd__hd"><h2 id="h-tiers">Prizes</h2></div>
              <ol className="gvtr">{g.tiers.map((t, i) => <li key={t.id}><i>{i + 1}</i><span><b>{t.name}</b><small>{t.prize}</small></span><em>{t.winners} {t.winners === 1 ? "winner" : "winners"}</em><small>{t.min > 0 ? (points >= t.min ? "Qualified" : `${t.min} points minimum`) : "No minimum"}</small></li>)}</ol>
            </section>
          )}

          <section className="gd__sec" aria-labelledby="h-about">
            <div className="gd__hd"><h2 id="h-about">About the prize</h2></div>
            <div className="gd__html" dangerouslySetInnerHTML={{ __html: g.html }} />
            <dl className="gd__facts">{[...facts(g), [g.ended ? "Ended" : "Closes", new Date(g.ends).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
            {g.rules && <details className="gd__rules"><summary>Rules and terms</summary><p>{g.rules}</p></details>}
          </section>
        </div>

        <aside className="gd__side" aria-label="Your entry">
          {member && entered ? (
            <div className="gvy">
              <p className="gvy__h">Your entry</p>
              <div className="gvy__n"><span><b>{points}</b><small>{points === 1 ? "point" : "points"}</small></span><span><b>{chance.toFixed(1)}%</b><small>win chance</small></span></div>
              <span className="gvy__bar" aria-hidden="true"><i style={{ width: `${Math.min(100, points)}%` }} /></span>
              <small className="gvy__cap">{points === 0 ? "Do one task to be in the draw." : `Up to 100 points per person. ${100 - points} to go.`}</small>

              <div className="gvy__st">
                <p><b>{streak}-day streak</b><small>{streak >= 30 ? "Top bonus reached" : `Day ${next[0]} pays +${next[1]}`}</small></p>
                <ol aria-label="Streak bonuses">{STREAK.map(([d, b]) => <li key={d} className={streak >= d ? "is-on" : ""}><b>{d}</b><small>+{b}</small></li>)}</ol>
                <span className="gvy__sb" aria-hidden="true"><i style={{ width: `${Math.min(100, ((streak - prev) / (next[0] - prev || 1)) * 100)}%` }} /></span>
                {live && (claimed ? <p className="gvy__ok"><Icon n="check" />Claimed for today, come back tomorrow</p> : <button type="button" className="pill gvy__claim" onClick={claim}>Claim today&apos;s bonus<Disc /></button>)}
              </div>

              <section className="gvy__inv" id="invite" ref={invite} aria-labelledby="h-inv">
                <p className="gvy__h" id="h-inv">Bring a friend</p>
                <small>When someone enters through your link, you get +{g.tasks.find((t) => t.type === "referral")?.points ?? 5} points.</small>
                <div className="gvy__link"><input readOnly value={link} aria-label="Your invite link" onFocus={(e) => e.currentTarget.select()} /><button type="button" onClick={copy}>{copied ? "Copied" : "Copy"}</button></div>
                <p className="gvy__nets">{NETS.map((n) => <button key={n} type="button" onClick={() => say(`Opens ${n} to share your link${g.sample ? ". Sample: nothing was sent." : ""}`)}>{n}</button>)}</p>
                <small>0 friends joined so far</small>
              </section>
            </div>
          ) : (
            <div className="gvy gy--how">
              <p className="gvy__h">How the draw works</p>
              <ol className="gvy__how">
                <li><b>Enter</b><span>One click, free. {member ? "" : "You need a TechPlay account."}</span></li>
                <li><b>Earn points</b><span>Each task adds points, and every point is a ticket. Check in daily and keep a streak for bonuses.</span></li>
                <li><b>The draw</b><span>When entries close, the winner is drawn at random, weighted by points. More points, better odds, never a sure thing.</span></li>
                <li><b>Open the crate</b><span>The winner opens the crate here and gets a notification. We contact you about claiming the prize.</span></li>
              </ol>
            </div>
          )}
        </aside>
      </div>

      {more.length > 0 && (
        <section className="wrap gd__more" aria-labelledby="h-more">
          <div className="hd"><h2 id="h-more">More giveaways</h2><a className="lnk" href={g.sample ? "/giveaways?sample=1" : "/giveaways"}>All giveaways</a></div>
          <ul className="gvk__g">{more.slice(0, 4).map((m) => <Card key={m.slug} g={m} />)}</ul>
        </section>
      )}
    </main>
  );
}
