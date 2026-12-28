import type { CSSProperties, ReactNode } from "react";
import { DisplayAd } from "@/components/ads/AdSense";
import { notFound } from "next/navigation";
import "../_story/story.css";
import "./gamefile.css";
import "./gamepage.css";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session, Track } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { Glyph } from "@/components/Glyph";
import { Icon } from "@/components/ui";
import { ReaderCard } from "@/components/ReaderCard";
import { getGame, vivid } from "@/lib/game";
import { getAlbum } from "@/lib/games";
import { getPremiere, ground, PNAV, SITE } from "@/lib/premiere";
import { sampleFor, sampleHref } from "@/lib/readers";
import { ratio } from "@/lib/shape";
import { OWNER } from "@/app/profile/[username]/owner";
import { Media, Pace, PeekHost, Story } from "./Game";
import { GameLayer } from "./Loot";
import { Reel } from "./Reel";
import { ShelfBtn } from "./Shelf";
import { Verdict } from "./Verdict";

/* A game's own page, "Izlog" (chosen 2026-12-24). Everything is read as before (lib/game.ts: the record, the pictures, the
   stores, the critics, the hours, the readers, the site's stories).
     the band     the top of the page stands on the colour of the game's picture, as the front page's hero stands on its
                  story's, and fades into the site's dark ground under the game's card
     the name     where the game sits in the database, what it is called, who made it (with the studio's mark); beside it,
                  over the pictures' column, the plate with the rating in the red disc (a game still ahead: the days to go)
     the frame    the game's wide picture with six of its pictures beside it; a press changes the frame or opens the gallery
     the card     laid low across the page on the game's colour, the box standing on it: when it is out and on what, the
                  facts, the shelf; on its darker bar the critics and the stores, each store in its own colours
     the body     the text with the tags, and beside it the details as a sheet of facts
     the play     one card on the game's colour: how long it takes and the reader's own score side by side, and on its
                  darker bar what players wrote
   Then the site's stories about the game as the Latest card. "Games like this" was taken off (2026-12-24).
   The candidates "Kutija" and "Platno" are in _obrisano/2026-12-24/game-page-izlog-prije, the page before the redesign
   (GamePage.tsx) in _obrisano/2026-12-28/ciscenje/izvor-prije. */

const css = (v: Record<string, string>) => v as CSSProperties;
type Firm = { name: string; href?: string };
const Line = ({ l }: { l: Firm[] }) => <>{l.map((x, i) => <span key={x.name}>{i > 0 && ", "}{x.href ? <a href={x.href}>{x.name}</a> : x.name}</span>)}</>;

/* Each store wears its own colours, the ones the front page gives the platforms (premiere.css, .stores); the known ones keep
   their mark and the rest get a plain cart */
type Mark = "steam" | "playstation" | "xbox" | "gog" | "epic";
const SHOP: [RegExp, string, Mark?][] = [
  [/steam/i, "steam", "steam"], [/playstation|psn/i, "playstation", "playstation"], [/xbox|microsoft/i, "xbox", "xbox"], [/gog/i, "gog", "gog"], [/epic/i, "epic", "epic"],
  [/amazon/i, "amazon"], [/google/i, "google"], [/nintendo/i, "nintendo"], [/apple|app store/i, "apple"],
];
const Cart = () => <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2.500l2.200 10.500h10.300L20 7.500H6.400" /><circle cx="9" cy="19" r="1.400" /><circle cx="17" cy="19" r="1.400" /></svg>;
const Globe = () => <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.500 2.700 3.800 5.700 3.800 9s-1.300 6.300-3.800 9c-2.500-2.700-3.800-5.700-3.800-9S9.500 5.700 12 3Z" /></svg>;
function Store({ name, url }: { name: string; url: string }) {
  const s = SHOP.find(([r]) => r.test(name));
  return <a className={s ? `is-${s[1]}` : undefined} href={url} rel="noopener noreferrer">{s?.[2] ? <Glyph n={s[2]} /> : <Cart />}{name}</a>;
}

/* what the ESRB's letters stand for, said beside the letter */
const AGE: Record<string, string> = { E: "Everyone", "E10+": "Everyone 10+", T: "Teen", M: "Mature 17+", AO: "Adults only 18+", RP: "Rating pending" };
type Fact = { k: string; x: ReactNode; wide?: boolean };

export async function GameFile({ slug }: { slug: string }) {
  const [d, g, album] = await Promise.all([getPremiere(), getGame(slug), getAlbum(OWNER)]);
  if (!g) notFound();
  const seed = { slug: g.slug, name: g.name, cover: g.cover };
  const [hue, shape] = await Promise.all([vivid(g.hero?.src ?? g.cover ?? ""), ratio(g.cover)]);
  const field = ground(hue);
  const news = await Promise.all(g.articles.filter((a) => a.img).slice(0, 4).map(async (a) => ({ ...a, field: ground(await vivid(a.img as string)) })));

  const review = g.articles.find((a) => a.score != null);
  const plats = g.plats ? g.plats.split(/\s*·\s*/).filter(Boolean) : [];
  const odd = shape < 0.66 || shape > 0.86;
  const cover = g.cover ? <span className={`gmf__cov${odd ? " is-odd" : ""}${shape > 1.2 ? " is-wide" : ""}`}><img src={g.cover} alt="" referrerPolicy="no-referrer" /></span> : null;

  /* the facts: who made it stands on the game's card, how it plays under "Details" */
  const top: [string, ReactNode][] = [];
  if (g.genres.length) top.push(["Genre", g.genres.join(", ")]);
  if (g.devs.length) top.push(["Developer", <Line key="d" l={g.devs} />]);
  if (g.pubs.length) top.push(["Publisher", <Line key="p" l={g.pubs} />]);
  if (g.seriesSlug) top.push(["Series", <a key="s" href={`${SITE}/games/series/${g.seriesSlug}`}>{g.seriesName || g.seriesSlug}</a>]);
  /* a short fact shares its row with the next one, a long one takes the row */
  const rest: Fact[] = [];
  const say = (k: string, s: string) => { if (s) rest.push({ k, x: s, wide: s.length > 30 }); };
  if (g.platforms) rest.push({ k: "Platforms", x: <span className="gmf__pl">{g.platforms.split(/,\s*/).map((p) => <i key={p}>{p}</i>)}</span>, wide: true });
  say("Modes", g.modes.join(", "));
  say("Together", g.together.join(", "));
  say("Perspective", g.views.join(", "));
  say("Engine", g.engine);
  if (g.age) rest.push({ k: "Age rating", x: <span className="gydt__age"><b>{g.age}</b>{AGE[g.age] && <span>{AGE[g.age]}</span>}</span> });
  if (g.langs.length) rest.push({ k: "Languages", x: <span title={g.langs.map((l) => l.name).join(", ")}>{g.langs.slice(0, 3).map((l) => l.name).join(", ")}{g.langs.length > 3 ? ` and ${g.langs.length - 3} more` : ""}</span>, wide: true });
  /* the short facts stand together, two to a row, and the long ones follow them */
  rest.sort((p, q) => Number(p.k !== "Platforms" && !!p.wide) - Number(q.k !== "Platforms" && !!q.wide));
  const links = [...g.reference, ...g.social];

  /* what the critics gave it, each a link to where the number comes from */
  const critics: { k: string; n: string | number; href?: string; ext?: boolean }[] = [];
  if (g.house) critics.push({ k: "TechPlay", n: g.house, href: review?.href });
  if (g.open) critics.push({ k: "OpenCritic", n: g.open.score, href: g.open.url, ext: true });
  if (g.meta) critics.push({ k: "Metacritic", n: g.meta.score, href: g.meta.url, ext: true });
  const Critics = critics.length > 0 ? (
    <div className="gmf__cr" role="group" aria-label="Critic scores">
      {critics.map((c) => c.href ? <a key={c.k} href={c.href} {...(c.ext ? { rel: "noopener noreferrer" } : {})}>{c.k}<b>{c.n}</b></a> : <span key={c.k}>{c.k}<b>{c.n}</b></span>)}
    </div>
  ) : null;
  const Stores = g.stores.length > 0 || g.website ? (
    <div className="gmf__st" role="group" aria-label="Where to get it">
      <span>Get it on</span>
      {g.stores.map((s) => <Store key={s.service} name={s.service} url={s.url} />)}
      {g.website && <a href={g.website} rel="noopener noreferrer nofollow"><Globe />Official site</a>}
    </div>
  ) : null;
  const Buttons = <div className="gmf__go"><ShelfBtn g={seed} kind="pill" />{g.soon && !(g.days > 0) && <Track slug={g.slug} name={g.name} />}<a className="track" href={`${SITE}/lists`}><Icon n="plus" /><span>Save to a list</span></a></div>;
  const When = <><small>{g.soon ? "Coming" : "Released"}</small><b>{g.when || "To be announced"}</b>{plats.length > 0 && <span className="gmf__pl">{plats.map((p) => <i key={p}>{p}</i>)}</span>}</>;

  /* the plate beside the name, over the pictures' column: the rating in the site's red disc and the way to the reader's own
     score; with no rating the site's own review score takes its place; a game still ahead shows the days to go on a white disc and
     the reminder */
  const rate = !g.soon ? <a className="track" href="#rate">Rate it yourself</a> : null;
  const ahead = g.soon && g.days > 0;
  const plate = g.rating ? (
    <div className="gyk__sc">
      <span className={`sc gyk__d${String(g.rating).length > 3 ? " is-4" : ""}`} aria-hidden="true"><b>{g.rating}</b></span>
      <p className="gyk__x"><span className="sr">Rated {g.rating} out of 10</span><b aria-hidden="true">Rating</b><small aria-hidden="true">out of 10</small></p>
      {rate}
    </div>
  ) : ahead ? (
    <div className="gyk__sc">
      <span className={`gyk__d gmf__leaf${g.days > 99 ? " is-3" : ""}`}><b>{g.days}</b></span>
      <p className="gyk__x"><b>{g.days === 1 ? "day to go" : "days to go"}</b>{g.when && <small>{g.when}</small>}</p>
      <Track slug={g.slug} name={g.name} />
    </div>
  ) : g.soon ? null : g.house && review?.href ? (
    <div className="gyk__sc">
      <span className={`sc gyk__d${String(g.house).length > 3 ? " is-4" : ""}`} aria-hidden="true"><b>{g.house}</b></span>
      <p className="gyk__x"><span className="sr">TechPlay scored it {g.house} out of 10</span><b aria-hidden="true">TechPlay</b><small aria-hidden="true">review score</small></p>
      <a className="track" href={review.href}>Read the review</a>
    </div>
  ) : (
    <div className="gyk__sc is-bare">
      <p className="gyk__x"><b>No rating yet</b><small>Be the first to score it</small></p>
      {rate}
    </div>
  );
  const maker = g.devs[0];
  const Title = (
    <div className={`gyk${plate ? "" : " is-solo"}`}>
      <div className="gyk__say">
        <nav className="sycr" aria-label="Breadcrumb"><a href={`${SITE}/games`}>Game Database</a>{g.genres[0] && <span>{g.genres[0]}</span>}</nav>
        <h1 className={g.name.length > 34 ? "long" : undefined}>{g.name}</h1>
        {(maker || (!g.soon && g.year)) && (
          <p className="gyk__by">
            {maker && <span className="gyk__dev">{maker.logo && <i className="gyk__lg"><img src={maker.logo} alt="" referrerPolicy="no-referrer" /></i>}<span><Line l={g.devs} /></span></span>}
            {!g.soon && g.year && <span>{g.year}</span>}
          </p>
        )}
      </div>
      {plate}
    </div>
  );

  /* how many of the game's pictures stand beside the frame: six, four or two */
  const n = g.media.length, na = n >= 6 ? 6 : n >= 4 ? 4 : n >= 2 ? 2 : 0;
  const bare = cover ? <span className="gmf__bare">{cover}</span> : null;

  /* ---- the parts under the top ---- */
  const About = (
    <section className="gys gyab" aria-labelledby="gy-ab">
      <h2 id="gy-ab">About</h2>
      {g.paras.length > 0 ? <Story paras={g.paras} /> : <p className="gyab__0">No description yet. The record will fill in as the database grows.</p>}
      {g.tags.length > 0 && <ul className="gpg__tg" aria-label="Tags">{g.tags.map((t) => <li key={t.name}>{t.href ? <a href={t.href}>{t.name}</a> : t.name}</li>)}</ul>}
    </section>
  );
  const Details = rest.length > 0 || g.needs.length > 0 || links.length > 0 ? (
    <section className="gys gysd gydt" aria-labelledby="gy-dt">
      <div className="gysd__in">
        <h2 id="gy-dt">Details</h2>
        {rest.length > 0 && <dl className="gydt__l">{rest.map((f) => <div key={f.k} className={f.wide ? "is-w" : undefined}><dt>{f.k}</dt><dd>{f.x}</dd></div>)}</dl>}
        {g.needs.length > 0 && <details className="gydt__n"><summary>System requirements</summary><dl>{g.needs.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x.join(", ")}</dd></div>)}</dl></details>}
      </div>
      {links.length > 0 && <div className="gysd__bar gydt__lk"><h3 id="gy-ln">Links</h3><ul className="gydt__ln" aria-labelledby="gy-ln">{links.map((s) => <li key={s.service}><a href={s.url} rel="noopener noreferrer">{s.service}</a></li>)}</ul></div>}
    </section>
  ) : null;

  /* the play: how long it takes and the reader's own score in one row, on one card; under them, on the card's darker bar,
     what players wrote. With no review yet a member preview shows the sample where there is one, and everyone is asked to
     write the first. A game still ahead has no score to give. */
  const r = g.readers, sample = r.reviews.length || g.soon ? undefined : sampleFor(g.slug);
  const count = (x: any[]): number => x.reduce((k, y) => k + 1 + count(y.replies ?? []), 0);
  const note = r.count === 0 ? "Nobody has rated this yet. Be the first." : r.count < 5 ? "Only a few readers have rated this so far." : `Readers say ${r.word}, ${r.avg} out of 5.`;
  const Hours = g.beat.length > 0 ? <div className="gyq__h"><Pace beat={g.beat} thin={g.thin} /></div> : null;
  const Rate = !g.soon ? (
    <div className="gpg__r gyq__r" id="rate" role="group" aria-labelledby="gy-rate">
      <h3 id="gy-rate">Played it?</h3>
      <p className="pt__sub">Score it out of ten. A few words are optional.</p>
      <Verdict g={seed} note={note} />
    </div>
  ) : null;
  const all = r.total > 3 ? <a className="btn" href={`/reader-reviews?game=${g.slug}`}>All reader reviews</a> : sample ? <a className="btn for-member" href={`/reader-reviews?game=${g.slug}&preview=sample`}>All reader reviews</a> : null;
  const Readers = !g.soon ? (
    <div className={`gyq__bar${r.reviews.length ? "" : " is-none"}`} id="readers" role="group" aria-labelledby="gy-rd">
      <div className="gyq__bh"><h3 id="gy-rd">Player reviews</h3>{all}</div>
      {r.reviews.length > 0 && <div className={`gyq__l n${r.reviews.length}`}>{r.reviews.map((x) => <ReaderCard key={x.id} showGame={false} c={{ href: `/profile/${x.username}/review/${g.slug}`, who: x.name, pic: x.avatar, rating: x.rating, when: x.when, text: x.text }} />)}</div>}
      {sample && <div className="gyq__l for-member"><p className="gyq__s">Sample: nobody has reviewed {g.name} in words yet, so this one is made up, to show the way in.</p><ReaderCard showGame={false} c={{ href: sampleHref(sample), who: sample.who, pic: sample.pic, rating: sample.rating, when: sample.when, text: sample.text, replies: count(sample.replies) }} /></div>}
      {r.reviews.length === 0 && <p className={`gyq__0${sample ? " for-guest" : ""}`}>Nobody has reviewed {g.name} in words yet. Score it and say why in a few words: your review gets its own page, and other players can reply to it.</p>}
    </div>
  ) : null;
  const Play = Hours || Rate ? (
    <section className={`gyq${Hours && Rate ? "" : " is-solo"}`} style={css({ "--c": field })} aria-labelledby="gy-pt">
      <h2 className="sr" id="gy-pt">Your playthrough</h2>
      <div className="gyq__top">{Hours}{Rate}</div>
      {Readers}
    </section>
  ) : null;

  return (
    <Session>
      <div className="P sty gmf gy gy--a">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <PeekHost>
        <GameLayer base={album} g={seed}>
          <main id="main" style={css({ "--c": field })}>
            <div className="gyband">
              <header className="wrap gya">
                {Title}
                <div className={`gya__show n${na}`}><Reel art={g.hero?.src} pos={g.hero?.pos} items={g.media} name={g.name} thumbs={na}>{bare}</Reel></div>
                <section className="gysh" style={css({ "--c": field })} aria-label={`${g.name} at a glance`}>
                  <div className="gysh__top">
                    {cover}
                    <div className="gmf__bx gysh__when">{When}</div>
                    {top.length > 0 && <dl className="gysh__f">{top.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>}
                    <div className="gysh__go">{Buttons}</div>
                  </div>
                  {(Critics || Stores) && <div className="gysh__bar">{Critics}{Stores}</div>}
                </section>
              </header>
            </div>

            <div className="wrap gya__body">
              <div className={`gya__two${Details ? "" : " is-solo"}`}>{About}{Details}</div>
              {Play}
            </div>

            {g.media.length > 0 && <section id="media" aria-label="Pictures and trailers"><Media items={g.media} name={g.name} strip={false} /></section>}

            {g.adWorthy && <aside className="wrap ad gmf__ad" aria-label="Advertisement"><DisplayAd /></aside>}

            {news.length > 0 && (
              <section className="wrap gmf__sec" id="news" aria-labelledby="gmf-n">
                <h2 id="gmf-n">On TechPlay</h2>
                <div className={`lte lte--row gmf__news n${news.length}`}>
                  {news.map((a) => (
                    <a className="lte__c" key={a.href} href={a.href} style={css({ "--c": a.field })}>
                      <span className="lte__p"><img src={a.img} alt="" loading="lazy" referrerPolicy="no-referrer" />{a.score != null && <i className="sc" aria-label={`Scored ${Number(a.score).toFixed(1)}`}><b>{Number(a.score).toFixed(1)}</b></i>}</span>
                      <span className="lte__x"><small className="lte__k"><strong>{a.kind}</strong>{a.when && <span>{a.when}</span>}</small><b>{a.title}</b></span>
                    </a>
                  ))}
                </div>
              </section>
            )}

            <p className="wrap gmf__da">Game and studio data from <a href="https://www.igdb.com" rel="noopener noreferrer">IGDB</a>, with release information from Steam, PlayStation, Xbox and Nintendo.</p>
          </main>
        </GameLayer>
        </PeekHost>
        <Foot wide />
        <TabBar on="games" />
        <SearchDialog />
      </div>
    </Session>
  );
}
