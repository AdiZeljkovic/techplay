"use client";
import { useState, type FormEvent } from "react";
import { SITE } from "@/lib/api";
import { ApiError, send, why } from "@/lib/client";
import { BUY, TRAILERS, type Person, type Place, type Review } from "@/lib/gta6";
import { Leonida } from "./Leonida";
import { Tabs, useDone } from "./Done";

const nf = (n: number) => n.toLocaleString("en-GB");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* TechPlay's verdict, straight from the published review: score, the five parts, the good and the bad */
function Verdict({ r }: { r: Review }) {
  return (
    <section className="vcr" aria-labelledby="vcr-h">
      <img className="vcr__bg" src={r.art} alt="" loading="lazy" />
      <div className="vcr__in wrap">
        <div className="vcr__s">
          <h2 id="vcr-h">Our review</h2>
          <p className="vcr__n"><b>{r.score.toFixed(1)}</b><span>{r.word}{r.cta && <small>{cap(r.cta)}</small>}</span></p>
          {r.conclusion && <p className="vcr__c">{r.conclusion}</p>}
          <p className="vcr__by">{r.avatar && <img src={r.avatar} alt="" width={32} height={32} loading="lazy" />}<span>{r.author}{r.author && ", "}{r.date}</span></p>
          <a className="vc__go" href={r.href}>Read the full review</a>
        </div>
        <div className="vcr__d">
          {r.ratings.length > 0 && <dl className="vcr__r">{r.ratings.map(([k, v]) => <div key={k}><dt>{cap(k)}</dt><dd>{v}</dd><i aria-hidden="true"><u style={{ width: `${Math.min(10, v) * 10}%` }} /></i></div>)}</dl>}
          {(r.pros.length > 0 || r.cons.length > 0) && (
            <div className="vcr__p">
              <div><h3>Good</h3><ul>{r.pros.map((p) => <li key={p}>{p}</li>)}</ul></div>
              <div><h3>Not so good</h3><ul className="is-neg">{r.cons.map((p) => <li key={p}>{p}</li>)}</ul></div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Trailers() {
  const [at, setAt] = useState(0), [play, setPlay] = useState(false), t = TRAILERS[at];
  return (
    <section className="vct wrap" id="trailers">
      <h2>Official trailers</h2>
      <div className="vct__g">
        <div className="vct__v">
          {play ? <iframe src={`https://www.youtube-nocookie.com/embed/${t.id}?autoplay=1&rel=0`} title={t.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            : <button type="button" onClick={() => setPlay(true)} aria-label={`Play ${t.title}`}><img src={`https://i.ytimg.com/vi/${t.id}/maxresdefault.jpg`} alt="" loading="lazy" /><i aria-hidden="true" /></button>}
        </div>
        <ul>{TRAILERS.map((x, i) => <li key={x.id}><button type="button" aria-current={i === at} onClick={() => { setAt(i); setPlay(false); }}><img src={`https://i.ytimg.com/vi/${x.id}/mqdefault.jpg`} alt="" loading="lazy" /><span><b>{x.title}</b><small>{x.date}</small></span></button></li>)}</ul>
      </div>
    </section>
  );
}

function Mail() {
  const [mail, setMail] = useState(""), [busy, setBusy] = useState(false), [ok, setOk] = useState(""), [bad, setBad] = useState("");
  /* the list confirms by email, so the answer to show is the server's own; 409 means the address is already on it */
  const join = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    setBusy(true); setBad("");
    try { setOk((await send<{ message?: string }>("/newsletter/subscribe", { method: "POST", body: { email: mail.trim() } })).message ?? "Check your email to confirm your subscription."); }
    catch (x) { if (x instanceof ApiError && x.status === 409) setOk(x.message); else setBad(why(x)); }
    setBusy(false);
  };
  return (
    <section className="vcn">
      <img src="/gta6/newsletter.webp" alt="" loading="lazy" />
      <div className="wrap">
        <h2>Don't miss a single GTA 6 drop</h2>
        <p>The latest news and updates, straight to your inbox.</p>
        {ok ? <p role="status">{ok}</p> : (
          <form onSubmit={join}><label className="vc__vh" htmlFor="vc-mail">Email address</label><input id="vc-mail" type="email" required value={mail} onChange={(e) => setMail(e.target.value)} placeholder="Your email address" /><button type="submit" disabled={busy}>{busy ? "Joining…" : "Join the crew"}</button></form>
        )}
        {bad && <p role="alert">{bad}</p>}
        <a className="vc__ln" href="https://discord.gg/wPQG9gUMXH">Or join our Discord</a>
      </div>
    </section>
  );
}

export function Hub({ places, cast, counts, news, review }: { places: Place[]; cast: Person[]; counts: { vehicles: number; weapons: number }; news: { title: string; href: string; image: string | null; excerpt: string }[]; review: Review | null }) {
  const { done } = useDone();
  const placed = places.filter((p) => p.x !== null).length;
  const been = places.filter((p) => done.has(`p:${p.key}`)).length, cars = [...done].filter((k) => k.startsWith("vehicles:")).length, guns = [...done].filter((k) => k.startsWith("weapons:")).length;
  const doors = [
    { h: "/gta6/characters", art: "/gta6/hero.jpg", pos: "60% 20%", t: "Characters", s: cast.length > 2 ? `Jason, Lucia and ${cast.length - 2} more` : "Jason, Lucia and the rest" },
    { h: "/gta6/vehicles", art: "/gta6/card-vehicles.webp", pos: "50% 50%", t: "Vehicles", s: counts.vehicles ? `${cars} of ${counts.vehicles} driven` : "The garage" },
    { h: "/gta6/weapons", art: "/gta6/card-weapons.webp", pos: "50% 50%", t: "Weapons", s: counts.weapons ? `${guns} of ${counts.weapons} used` : "The arsenal" },
    { h: "/gta6/everything-we-know", art: "/gta6/card-everything.webp", pos: "50% 60%", t: "Facts and FAQ", s: "Release, platforms, price, PC" },
  ];

  return (
    <main id="main" className="vc is-live">
      <section className="vch">
        <Leonida places={places} hero />
        <div className="vch__art" aria-hidden="true"><img src="/gta6/hero.jpg" alt="" /></div>
        <Tabs at="/gta6" />
        <div className="vch__in wrap">
          <h1 className="vc__vh">GTA 6 Hub</h1>
          <img className="vch__logo" src="/gta6/logo.png" alt="Grand Theft Auto VI" width={245} height={200} />
          <p className="vch__l">Out now on PlayStation 5 and Xbox Series X|S.</p>
          {review && <a className="vch__rv" href={review.href}><b>{review.score.toFixed(1)}</b><span><strong>{review.word}</strong><small>TechPlay review</small></span></a>}
          {placed > 0 && <div className="vch__pr">
            <p><b>{nf(been)}</b> of {nf(placed)} places visited</p>
            <i aria-hidden="true"><u style={{ width: `${been / placed * 100}%` }} /></i>
          </div>}
          <div className="vch__v"><a className="vc__go" href="/gta6/map">Track your map</a><a className="vc__ln" href={`${SITE}/games/grand-theft-auto-vi`}>Open the game page</a></div>
        </div>
        <a className="vch__map" href="/gta6/map">Open the full map{places.length > 0 && `, ${nf(places.length)} locations`}</a>
      </section>

      <ul className="vcd">
        {doors.map((d) => <li key={d.h}><a href={SITE + d.h}><img src={d.art} alt="" style={{ objectPosition: d.pos }} loading="lazy" /><span><b>{d.t}</b><small>{d.s}</small></span></a></li>)}
      </ul>

      {review && <Verdict r={review} />}

      <Trailers />

      <section className="vcb" id="buy">
        <img src="/gta6/preorder.webp" alt="" loading="lazy" />
        <div className="wrap">
          <h2>Get GTA 6</h2>
          <ul className="vcb__e">{BUY.editions.map((e) => <li key={e.name}><b>{e.price}</b><span>{e.name}</span><small>{e.has}</small></li>)}</ul>
          <div className="vcb__v">
            <a className="vc__go" href={BUY.ps} target="_blank" rel="noopener noreferrer sponsored">PlayStation 5</a>
            <a className="vc__go" href={BUY.xbox} target="_blank" rel="noopener noreferrer sponsored">Xbox Series X|S</a>
            <span>PC not announced</span>
            <a className="vc__ln" href={BUY.rockstar} target="_blank" rel="noopener noreferrer">Collector's Box at Rockstar</a>
          </div>
          <small>US prices on the PlayStation Store, checked 7 November 2026.</small>
        </div>
      </section>

      {news.length > 0 && (
        <section className="vcw wrap">
          <header><h2>Latest GTA 6 news</h2><a className="vc__ln" href={`${SITE}/games/grand-theft-auto-vi#news`}>More on the game</a></header>
          <ul>{news.map((a) => <li key={a.href}><a href={a.href}>{a.image ? <img src={a.image} alt="" loading="lazy" /> : <i />}<b>{a.title}</b></a></li>)}</ul>
        </section>
      )}

      <Mail />
    </main>
  );
}
