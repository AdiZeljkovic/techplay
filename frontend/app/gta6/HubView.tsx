"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, send, store, why } from "@/lib/client";
import { BUY, TRAILERS, type Person, type Review, type Story } from "@/lib/gta6";
import { KINDS } from "@/lib/gtaKinds";
import { GOT, Tabs, useDone } from "./Done";
import { KindIcon } from "./KindIcon";

/* The hub of a game people are playing: the map and what is left to find, help for where they are stuck, then everything else.
   Before launch it was a countdown; what sold the game (trailers, editions) now sits at the bottom. */
const nf = (n: number) => n.toLocaleString("en-GB");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/* Eight of the lists the game's own 100% asks for, the ones people look up most */
const LIST = ["card", "flamingo", "waink", "stunt", "magazine", "treasure", "gang", "bank"];

type Props = { counts: Record<string, number>; total: number; cast: Person[]; things: { vehicles: number; weapons: number }; help: Story[]; news: Story[]; review: Review | null };

function Checklist({ counts }: { counts: Record<string, number> }) {
  const [got, setGot] = useState<Record<string, number>>({});
  /* the map keeps the tally as it goes, so this page does not need eleven thousand places to count them */
  useEffect(() => { try { setGot(JSON.parse(store.get(GOT) ?? "{}")); } catch { /* nothing kept */ } }, []);
  const full = KINDS.filter((k) => k.full && counts[k.k]), have = full.reduce((n, k) => n + Math.min(got[k.k] ?? 0, counts[k.k]), 0), all = full.reduce((n, k) => n + counts[k.k], 0);
  return (
    <div className="ghm__list">
      <h3>Your 100%</h3>
      <p>{have ? `${nf(have)} of ${nf(all)} found.` : `${nf(all)} things to find, do and rob.`} Tick them off on the map.</p>
      <ul>
        {LIST.map((id) => KINDS.find((k) => k.k === id)!).filter((k) => counts[k.k]).map((k) => {
          const n = Math.min(got[k.k] ?? 0, counts[k.k]);
          return <li key={k.k}><a href={`/gta6/map?show=${k.k}`}><KindIcon k={k} /><b>{k.name}</b><small>{nf(n)} of {nf(counts[k.k])}</small><i aria-hidden="true"><u style={{ width: `${(n / counts[k.k]) * 100}%` }} /></i></a></li>;
        })}
      </ul>
      <a className="ghm__all" href="/gta6/map">See every list</a>
    </div>
  );
}

const Cards = ({ items }: { items: Story[] }) => (
  <div className="lte lte--row">
    {items.map((a) => (
      <a className="lte__c" href={a.href} key={a.href}>
        <span className="lte__p">{a.image && <img src={a.image} alt="" width={640} height={360} loading="lazy" />}</span>
        <span className="lte__x"><small className="lte__k"><strong>{a.label}</strong></small><b>{a.title}</b></span>
      </a>
    ))}
  </div>
);

function Verdict({ r }: { r: Review }) {
  return (
    <section className="ghr wrap" aria-labelledby="gr-h">
      <div className="ghr__b">
        <div className="ghr__s">
          <h2 id="gr-h">Our review</h2>
          <p className="ghr__n"><b>{r.score.toFixed(1)}</b><span>{r.word}{r.cta && <small>{cap(r.cta)}</small>}</span></p>
          {r.conclusion && <p className="ghr__c">{r.conclusion}</p>}
          <a className="vc__go" href={r.href}>Read the full review</a>
        </div>
        <div className="ghr__d">
          {r.ratings.length > 0 && <dl>{r.ratings.map(([k, v]) => <div key={k}><dt>{cap(k)}</dt><dd>{v}</dd><i aria-hidden="true"><u style={{ width: `${Math.min(10, v) * 10}%` }} /></i></div>)}</dl>}
          {(r.pros.length > 0 || r.cons.length > 0) && (
            <div className="ghr__p">
              <div><h3>Good</h3><ul>{r.pros.map((p) => <li key={p}>{p}</li>)}</ul></div>
              <div><h3>Not so good</h3><ul>{r.cons.map((p) => <li key={p}>{p}</li>)}</ul></div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Watch() {
  const [at, setAt] = useState(0), [play, setPlay] = useState(false), t = TRAILERS[at];
  return (
    <div className="ghw__t" id="trailers">
      <h2>Trailers</h2>
      <div className="ghw__v">
        {play ? <iframe src={`https://www.youtube-nocookie.com/embed/${t.id}?autoplay=1&rel=0`} title={t.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          : <button type="button" onClick={() => setPlay(true)} aria-label={`Play ${t.title}`}><img src={`https://i.ytimg.com/vi/${t.id}/maxresdefault.jpg`} alt="" loading="lazy" /><i aria-hidden="true" /></button>}
      </div>
      <div className="ghw__k" role="group" aria-label="Which trailer">{TRAILERS.map((x, i) => <button type="button" key={x.id} aria-pressed={i === at} onClick={() => { setAt(i); setPlay(false); }}><b>{x.title}</b><small>{x.date}</small></button>)}</div>
    </div>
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
    <section className="ghn wrap">
      <div className="ghn__b">
        <div><h2>GTA 6 news by email</h2><p>Updates, new finds and guides. Or <a href="https://discord.gg/wPQG9gUMXH">join our Discord</a>.</p></div>
        {ok ? <p role="status">{ok}</p> : (
          <form onSubmit={join}><label className="vc__vh" htmlFor="vc-mail">Email address</label><input id="vc-mail" type="email" required value={mail} onChange={(e) => setMail(e.target.value)} placeholder="Your email address" /><button type="submit" disabled={busy}>{busy ? "Joining…" : "Subscribe"}</button></form>
        )}
        {bad && <p role="alert">{bad}</p>}
      </div>
    </section>
  );
}

export function HubView({ counts, total, cast, things, help, news, review }: Props) {
  const { done } = useDone();
  const cars = [...done].filter((k) => k.startsWith("vehicles:")).length, guns = [...done].filter((k) => k.startsWith("weapons:")).length;
  const doors = [
    { h: "/gta6/characters", art: "/gta6/hero.jpg", pos: "62% 20%", t: "Characters", s: cast.length > 2 ? `Jason, Lucia and ${cast.length - 2} more` : "Jason, Lucia and the rest" },
    { h: "/gta6/vehicles", art: "/gta6/card-vehicles.webp", pos: "50% 60%", t: "Vehicles", s: cars ? `${cars} of ${things.vehicles} driven` : things.vehicles ? `${things.vehicles} in the garage` : "The garage" },
    { h: "/gta6/weapons", art: "/gta6/card-weapons.webp", pos: "50% 40%", t: "Weapons", s: guns ? `${guns} of ${things.weapons} used` : things.weapons ? `${things.weapons} in the arsenal` : "The arsenal" },
    { h: "/gta6/everything-we-know", art: "/gta6/card-everything.webp", pos: "50% 70%", t: "Facts and FAQ", s: "Platforms, price, storage, PC" },
  ];

  return (
    <main id="main" className="vc gh">
      <section className="gh__top">
        <img className="gh__art" src="/gta6/hero.jpg" alt="" fetchPriority="high" />
        <Tabs at="/gta6" />
        <div className="gh__in wrap">
          <h1><img src="/gta6/logo.png" alt="GTA 6 Hub: Grand Theft Auto VI" width={245} height={200} /></h1>
          <p>Out now on PlayStation 5 and <span>Xbox Series X|S</span>.</p>
          <div className="gh__v">
            <a className="vc__go" href="/gta6/map">Open the map</a>
            {review && <a className="gh__rv" href={review.href}><b>{review.score.toFixed(1)}</b><span>Our review</span></a>}
          </div>
        </div>
      </section>

      <section className="ghm wrap" aria-labelledby="gm-h">
        <header className="gh__h"><h2 id="gm-h">The map of Leonida</h2><a className="vc__ln" href="/gta6/map">Open the full map</a></header>
        <div className="ghm__b">
          <a className="ghm__map" href="/gta6/map" aria-label="Open the interactive map"><img src="/gta6/leonida.webp" alt="" loading="lazy" />{total > 0 && <span><b>{nf(total)}</b> places, from safes and stunt jumps to every collectible card</span>}</a>
          <Checklist counts={counts} />
        </div>
      </section>

      {help.length > 0 && <section className="ghc wrap"><header className="gh__h"><h2>Help with the game</h2></header><Cards items={help} /></section>}

      <section className="ghd wrap" aria-label="More in the hub">
        <ul>{doors.map((d) => <li key={d.h}><a href={d.h}><img src={d.art} alt="" style={{ objectPosition: d.pos }} loading="lazy" /><span><b>{d.t}</b><small>{d.s}</small></span></a></li>)}</ul>
      </section>

      {review && <Verdict r={review} />}

      {news.length > 0 && <section className="ghc wrap"><header className="gh__h"><h2>Latest GTA 6 news</h2><a className="vc__ln" href="/games/grand-theft-auto-vi">The game&apos;s page</a></header><Cards items={news} /></section>}

      <section className="ghw wrap">
        <Watch />
        <div className="ghw__b" id="buy">
          <h2>Get the game</h2>
          <ul>{BUY.editions.map((e) => <li key={e.name}><b>{e.name}<span>{e.price}</span></b><small>{e.has}</small></li>)}</ul>
          <p>No PC version has been announced. US prices on the PlayStation Store, checked 7 November 2026.</p>
          <div><a className="vc__go" href={BUY.ps} target="_blank" rel="noopener noreferrer sponsored">PlayStation 5</a><a className="vc__go" href={BUY.xbox} target="_blank" rel="noopener noreferrer sponsored">Xbox Series X|S</a></div>
        </div>
      </section>

      <Mail />
    </main>
  );
}
