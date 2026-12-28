"use client";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { Crate } from "@/app/giveaways/Crate";
import { Card, Clock, Disc, Face, HoldBtn, nf, useHold } from "@/app/giveaways/parts";
import { refresh, send, store, useApi, why } from "@/lib/client";
import { inviteLink, NETS, STREAK, facts, money, type Entry, type Gv, type Task, type Who } from "@/lib/giveaways";

type View = "live" | "soon" | "closed" | "won" | "lost" | "off";
const SHARES = new Set(["share_giveaway", "facebook_share", "twitter_retweet"]);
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
const pts = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
const names = (w: Who[]) => (w.length > 1 ? `${w.slice(0, -1).map((x) => x.username).join(", ")} and ${w[w.length - 1].username}` : w[0]?.username ?? "");

/* One giveaway, the whole road on one page: the crate holding the prize up top, then enter, earn points, and the draw.
   The crate opens only for a winner. What you have in it (points, tasks, streak, your link) is your entry, as the API answers it after every step. */
export function Drop({ g, more }: { g: Gv; more: Gv[] }) {
  const { user, ready, account } = useSession(), member = ready && user === "member", path = `/giveaways/${encodeURIComponent(g.slug)}`;
  const own = useApi(member ? `${path}/my-entry` : null), e = (own.data?.data ?? null) as Entry | null, entered = !!e, asking = member && own.loading;
  const board = useApi(`${path}/leaderboard`, { every: 60000 }), top = ((board.data?.data ?? []) as { rank: number; username: string; avatar?: string; points: number }[]).filter((x) => x.points > 0);
  /* the page can be a minute old and the clock keeps running while it is open */
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const f = () => setNow(Date.now()); f(); const i = setInterval(f, 5000); return () => clearInterval(i); }, []);
  const over = g.ended || (now !== null && now >= Date.parse(g.ends)), live = !over && (g.active || (g.status === "active" && now !== null && now >= Date.parse(g.starts)));
  const prize = e?.won_prize ?? (account && member && g.winners.some((w) => w.username === account.username) ? g.prize : null);
  const view: View = g.status === "cancelled" ? "off" : live ? "live" : !over ? "soon" : prize ? "won" : g.drawn ? "lost" : "closed";

  const [busy, setBusy] = useState(""), [note, setNote] = useState<{ t: string; bad?: boolean } | null>(null), [sharing, setSharing] = useState<number | null>(null), [copied, setCopied] = useState(false), [open, setOpen] = useState(false);
  const invite = useRef<HTMLElement>(null), timer = useRef(0), code = `giveaway-ref:${g.slug}`;
  const tell = (t: string, bad = false) => { setNote({ t, bad }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setNote(null), bad ? 7000 : 4200); };
  /* Somebody's invite link brought you: the code waits here until you enter, through a sign-in if need be */
  useEffect(() => { const r = new URLSearchParams(location.search).get("ref"); if (r && /^[A-Za-z0-9]{4,16}$/.test(r)) store.set(code, r); return () => clearTimeout(timer.current); }, [code]);

  const points = Number(e?.total_points ?? 0), chance = Number(e?.win_chance ?? 0), streak = Number(e?.streak_days ?? 0), done = e?.completed_task_ids ?? [];
  const { charge, pct, bind } = useHold(() => setOpen(true), view === "won" && !open);
  const todo = g.tasks.filter((t) => t.type !== "referral"), still = todo.filter((t) => !done.includes(t.id)).reduce((a, t) => a + t.points, 0), friend = g.tasks.find((t) => t.type === "referral");
  const next = STREAK.find(([d]) => d > streak) ?? STREAK[STREAK.length - 1];
  const prev = [...STREAK].reverse().find(([d]) => d <= streak)?.[0] ?? 0;
  const goal = g.goal ? Math.min(100, Math.round((g.entries / g.goal) * 100)) : 0;
  const link = e ? inviteLink(g.slug, e.referral_code) : "", words = `I'm in to win ${g.prize || g.title} on TechPlay. Enter with me:`;

  /* One write at a time. The answer is the entry as it stands now, so nothing here adds points up by itself. */
  const act = async (what: string, to: string, body?: unknown): Promise<any> => {
    if (busy) return null;
    setBusy(what);
    try { const r = await send(path + to, { method: "POST", body: body ?? {} }); own.put({ data: r.data }); void board.reload(); return r; } catch (x) { tell(why(x), true); return null; } finally { setBusy(""); }
  };
  const enter = async () => {
    const ref = store.get(code), r = await act("enter", "/enter", ref ? { referral_code: ref } : {});
    if (r) { store.del(code); void refresh("/giveaways/hub"); tell("You are in. Now earn points: each one is a ticket."); }
  };
  const finish = async (t: Task) => { const r = await act(`t${t.id}`, `/tasks/${t.id}/complete`); if (r) { const got = Number(r.data.total_points) - points; tell(got > 0 ? `Task done, +${pts(got)}.` : "Task done. You already hold the most points one person can have."); } };
  const complete = (t: Task) => {
    if (!entered || !live || busy) return;
    if (t.type === "referral") { invite.current?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (SHARES.has(t.type)) { setSharing(sharing === t.id ? null : t.id); return; }
    if (t.url) window.open(t.url, "_blank", "noopener");
    void finish(t);
  };
  const go = (to: (l: string, w: string) => string) => window.open(to(link, words), "_blank", "noopener");
  const claim = async () => {
    const r = await act("daily", "/daily-bonus"), s = r?.streak;
    if (s) tell(s.bonus > 0 ? `Day ${s.streak} streak, +${s.bonus} bonus points.` : s.streak > 1 ? `Day ${s.streak} of your streak.` : "Day 1. Come back tomorrow to keep the streak.");
  };
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 2000); return true; } catch { tell("Your browser did not let us copy. Select the link and copy it by hand.", true); return false; } };

  const pill = view === "live" ? <span className="gvp is-live">Live now</span> : view === "soon" ? <span className="gvp">Opens soon</span> : view === "off" ? <span className="gvp">Cancelled</span> : view === "closed" ? <span className="gvp">Entries closed</span> : <span className="gvp is-won">Winner drawn</span>;
  return (
    <main id="main" className={`gd is-${view}${open ? " is-open" : ""}`}>
      <section className="gd__hero" aria-labelledby="h-gd">
        <Crate charge={charge} open={open} full prize={g.prizeImage} name={g.prize} />
        <div className="wrap gd__in">
          <nav className="crumbs" aria-label="Breadcrumb"><a href="/">TechPlay</a><a href="/giveaways">Giveaways</a><span>{g.title}</span></nav>
          <div className="gd__txt">
            <p className="gd__tags">{pill}</p>
            <h1 id="h-gd">{g.title}</h1>
            <p className="gd__prize"><b>{g.prize}</b>{g.value > 0 && <span>{money(g.value)} value</span>}</p>

            {view === "live" && <>
              <Clock to={g.ends} label="Entries close in" />
              <div className="gd__run">
                <span><b>{nf(g.entries)}</b> taking part</span>
                {g.goal > 0 && <span className="gd__goal" role="progressbar" aria-valuenow={goal} aria-valuemin={0} aria-valuemax={100} aria-label="Entries towards the goal"><i style={{ width: `${goal}%` }} /><small>Goal {nf(g.goal)}</small></span>}
              </div>
              <div className="gd__cta">
                {!member ? <><a className="pill" href="/login">Sign in to enter<Disc /></a><a className="lnk" href="/register">Create a free account</a></>
                  : !entered ? <><button type="button" className="pill" disabled={!!busy || asking} onClick={() => void enter()}>{busy === "enter" ? "Entering" : "Enter giveaway"}<Disc /></button><span className="gd__hint">Free, one click</span></>
                  : <><a className="pill" href="#earn">Earn points<Disc /></a><span className="gd__in-ok"><Icon n="check" />You are in{points > 0 ? `, ${pts(points)}` : ""}</span></>}
              </div>
              {note?.bad && !entered && <p className="gd__note is-bad" role="alert">{note.t}</p>}
              <p className="gd__tease">Win it, and this crate opens for you.</p>
            </>}

            {view === "soon" && <><Clock to={g.starts} label="Opens in" /><p className="gd__say">Entries open when the clock runs out. Every point you earn then is a ticket in the draw.</p></>}

            {view === "closed" && <p className="gd__say">Entries are closed. The team draws the winner next, at random and weighted by points. The name shows up here, and the winner gets a notification.{entered && <><br /><b>Your entry: {pts(points)}, a {chance.toFixed(1)}% chance.</b></>}</p>}

            {view === "off" && <p className="gd__say">This giveaway was cancelled, so nobody is drawn.</p>}

            {view === "won" && (open ? (
              <div className="gd__won" role="status">
                <p className="gd__eb">It is yours</p>
                <p className="gd__big">{prize}</p>
                <p className="gd__say">We will contact you about claiming it. It is waiting in your notifications too.</p>
                <div className="gd__cta"><button type="button" className="lnk" onClick={() => setOpen(false)}>Close the crate</button></div>
              </div>
            ) : <>
              <p className="gd__eb">The draw is done, and it picked you</p>
              <p className="gd__say">{e && points > 0 ? `Out of ${nf(g.entries)} ${g.entries === 1 ? "entry" : "entries"}, your ${pts(points)} came up. ` : ""}The crate is yours to open.</p>
              <div className="gd__cta"><HoldBtn pct={pct} bind={bind} idle="Hold to open your crate" /></div>
            </>)}

            {view === "lost" && <>
              {g.winners.length === 1 ? (
                <div className="gd__wn">
                  <Face who={g.winners[0]} />
                  <span><small>Drawn at random</small><b>{g.winners[0].username} won</b></span>
                </div>
              ) : <p className="gd__say"><b>{g.winners.length ? `${names(g.winners)} won.` : "The draw is done."}</b></p>}
              <p className="gd__say">{entered ? `Your ${pts(points)} ${points === 1 ? "was" : "were"} a ${chance.toFixed(1)}% chance. Not this time.` : g.winners.length ? "Congratulations to them." : ""}{more.length > 0 ? " The next crate is already waiting." : ""}</p>
              {more.length > 0 && <div className="gd__cta"><a className="pill" href={`/giveaway/${more[0].slug}`}>Next giveaway<Disc /></a></div>}
            </>}
          </div>
        </div>
      </section>

      <div className="wrap gd__body">
        <div className="gd__main">
          {g.tasks.length > 0 && <section id="earn" className="gd__sec" aria-labelledby="h-earn">
            <div className="gd__hd">
              <h2 id="h-earn">Earn points</h2>
              {entered && todo.length > 0 && <p>{todo.filter((t) => done.includes(t.id)).length} of {todo.length} done{still > 0 && live ? `, ${pts(still)} still up for grabs` : ""}</p>}
            </div>
            <p className="gd__lede">Every point is one more ticket in the draw. {live && !entered ? "Enter first, then the tasks open." : "You need at least one point to be drawn."}</p>
            <ul className={`gvt${!entered || !live ? " is-locked" : ""}`}>
              {[...g.tasks].sort((a, b) => Number(b.required) - Number(a.required)).map((t) => {
                const k = kind(t), ok = done.includes(t.id);
                return (
                  <li key={t.id} className={ok ? "is-done" : ""}>
                    <span className="gvt__ic" aria-hidden="true">{k.icon}</span>
                    <span className="gvt__b">
                      <b>{t.title}</b>
                      <small>{t.description || k.d}</small>
                      {(t.required || t.daily) && <span className="gvt__tags">{t.required && <em>Required</em>}{t.daily && <em>Daily</em>}</span>}
                    </span>
                    <span className="gvt__pt"><b>+{t.points}</b><small>{t.type === "referral" ? "per friend" : t.points === 1 ? "point" : "points"}</small></span>
                    {ok ? <span className="gvt__ok"><Icon n="check" />{t.daily ? "Back tomorrow" : "Done"}</span>
                      : <button type="button" className="gvt__go" disabled={!entered || !live || !!busy} onClick={() => complete(t)} aria-expanded={sharing === t.id ? true : undefined}>{busy === `t${t.id}` ? "Saving" : k.cta}</button>}
                    {sharing === t.id && (
                      <span className="gvt__share" role="group" aria-label="Share to">{NETS.map(([n, to]) => <button key={n} type="button" disabled={!!busy} onClick={() => { go(to); setSharing(null); void finish(t); }}>{n}</button>)}<button type="button" disabled={!!busy} onClick={async () => { if (await copy()) { setSharing(null); void finish(t); } }}>Copy link</button></span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>}
          <p className={`gd__note${note?.bad ? " is-bad" : ""}`} role="status" aria-live="polite">{note?.t}</p>

          {g.tiers.length > 0 && (
            <section className="gd__sec" aria-labelledby="h-tiers">
              <div className="gd__hd"><h2 id="h-tiers">Prizes</h2></div>
              <ol className="gvtr">{g.tiers.map((t, i) => <li key={t.id}><i>{i + 1}</i><span><b>{t.name}</b><small>{t.prize}{t.won.length > 0 ? `${t.prize ? ". " : ""}Won by ${names(t.won)}` : ""}</small></span><em>{t.winners} {t.winners === 1 ? "winner" : "winners"}</em><small>{t.min > 0 ? (entered && points >= t.min ? "Qualified" : `${pts(t.min)} minimum`) : "No minimum"}</small></li>)}</ol>
            </section>
          )}

          <section className="gd__sec" aria-labelledby="h-about">
            <div className="gd__hd"><h2 id="h-about">About the prize</h2></div>
            {g.html && <div className="gd__html" dangerouslySetInnerHTML={{ __html: g.html }} />}
            <dl className="gd__facts">{[...facts(g), [g.ended ? "Ended" : "Closes", new Date(g.ends).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Sarajevo" })]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
            {g.rules && <details className="gd__rules"><summary>Rules and terms</summary><p>{g.rules}</p></details>}
          </section>
        </div>

        <aside className="gd__side" aria-label="Your entry">
          {member && e ? (
            <div className="gvy">
              <p className="gvy__h">Your entry</p>
              <div className="gvy__n"><span><b>{points}</b><small>{points === 1 ? "point" : "points"}</small></span><span><b>{chance.toFixed(1)}%</b><small>win chance</small></span></div>
              {g.most > 0 && <span className="gvy__bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (points / g.most) * 100)}%` }} /></span>}
              <small className="gvy__cap">{points === 0 ? (live ? "Do one task to be in the draw." : "Without a point there was no ticket in the draw.") : g.most > 0 ? (points >= g.most ? `You hold all ${g.most} points one person can have.` : `Up to ${g.most} points per person. ${g.most - points} to go.`) : ""}</small>

              <div className="gvy__st">
                <p><b>{streak}-day streak</b><small>{streak >= 30 ? "Top bonus reached" : `Day ${next[0]} pays +${next[1]}`}</small></p>
                <ol aria-label="Streak bonuses">{STREAK.map(([d, b]) => <li key={d} className={streak >= d ? "is-on" : ""}><b>{d}</b><small>+{b}</small></li>)}</ol>
                <span className="gvy__sb" aria-hidden="true"><i style={{ width: `${Math.min(100, ((streak - prev) / (next[0] - prev || 1)) * 100)}%` }} /></span>
                {live && (!e.can_claim_daily_bonus ? <p className="gvy__ok"><Icon n="check" />Claimed for today, come back tomorrow</p> : <button type="button" className="pill gvy__claim" disabled={!!busy} onClick={() => void claim()}>{busy === "daily" ? "Checking in" : "Check in for today"}<Disc /></button>)}
              </div>

              {live && <section className="gvy__inv" id="invite" ref={invite} aria-labelledby="h-inv">
                <p className="gvy__h" id="h-inv">Bring a friend</p>
                <small>{friend ? `When someone enters through your link, you get +${pts(friend.points)}.` : "Send your link to someone who would want this prize."}</small>
                <div className="gvy__link"><input readOnly value={link} aria-label="Your invite link" onFocus={(x) => x.currentTarget.select()} /><button type="button" onClick={() => void copy()}>{copied ? "Copied" : "Copy"}</button></div>
                <p className="gvy__nets">{NETS.map(([n, to]) => <button key={n} type="button" onClick={() => go(to)}>{n}</button>)}</p>
                {friend && <small>{Number(e.referral_count) === 1 ? "1 friend" : `${nf(Number(e.referral_count ?? 0))} friends`} joined so far</small>}
              </section>}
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
          {member && own.error && <p className="gvr__0">Your entry did not load. <button type="button" onClick={() => void own.reload()}>Try again</button></p>}
          {top.length > 0 && (
            <section className="gvr" aria-labelledby="h-top">
              <h2 id="h-top">Most points</h2>
              <ol className="gvr__w is-top">{top.map((x) => <li key={x.username} className={account?.username === x.username ? "is-me" : ""}><Face who={{ username: x.username, avatar: x.avatar ?? undefined }} /><b>{x.username}</b><small>{pts(x.points)}</small></li>)}</ol>
            </section>
          )}
        </aside>
      </div>

      {more.length > 0 && (
        <section className="wrap gd__more" aria-labelledby="h-more">
          <div className="hd"><h2 id="h-more">More giveaways</h2><a className="lnk" href="/giveaways">All giveaways</a></div>
          <ul className="gvk__g">{more.slice(0, 4).map((m) => <Card key={m.slug} g={m} />)}</ul>
        </section>
      )}
    </main>
  );
}
