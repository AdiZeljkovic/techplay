import "./premiere/premiere.css";
import "./premiere/home.css";
import "./premiere/head.css";
import "./premiere/phone.css";
import "./premiere/plakat.css";
import { HeroFrame } from "./premiere/HeroFrame";
import { HeroPhone } from "./premiere/HeroPhone";
import { Releases } from "./premiere/Releases";
import { Reviews } from "./premiere/Reviews";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog, SearchTrigger } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { Glyph } from "@/components/Glyph";
import { menusX } from "./premiere/MenusX";
import { Browse } from "./premiere/Browse";
import { Community } from "./premiere/Community";
import { Guides } from "./premiere/Guides";
import { Foot } from "./premiere/Foot";
import { Motion } from "./premiere/Motion";
import { FirstSteps } from "./premiere/FirstSteps";
import { LibGo, LibMine, LibTitle } from "./premiere/Mine";
import { DisplayAd } from "@/components/ads/AdSense";
import { generatePageMetadata } from "@/lib/seo";
import { getPremiere, PNAV, SITE } from "@/lib/premiere";
import { toolArt } from "@/lib/nav";

export const generateMetadata = () => generatePageMetadata("/", { title: "TechPlay: gaming news, reviews, release dates and your game library", description: "Gaming news, reviews, release dates and one library for everything you play." });
/* A published story clears this page at once (api/revalidate); the timer is for what nobody publishes: the ranking, Discord, days left */
export const revalidate = 300;

/* Latest ("U boji", chosen 2026-12-22): seven stories, each a closed card on the colour of its own picture, the picture framed inside it.
   Three large and four smaller; the newest is first. Hardware further down is the same card, four in one row. */
const LtShot = ({ a, w }: { a: any; w: number }) => <span className="lte__p"><img src={a.img} alt="" width={w} height={Math.round((w * 9) / 16)} loading="lazy" />{a.score != null && <i className="sc"><b>{a.score.toFixed(1)}</b></i>}</span>;
const Latest = ({ items, row }: { items: any[]; row?: boolean }) => (
  <div className={row ? "lte lte--row" : "lte"}>
    {items.slice(0, row ? 4 : 7).map((a, i) => (
      <a className="lte__c" href={a.url} key={a.url}>
        <LtShot a={a} w={!row && i < 3 ? 880 : 640} />
        <span className="lte__x">
          <small className="lte__k"><strong>{a.label}</strong><span>{a.stamp}</span></small>
          <b>{a.title}</b>
          {!row && i < 3 && a.author && <small className="lte__by">{a.avatar && <img src={a.avatar} alt="" width={24} height={24} loading="lazy" />}{a.author}</small>}
        </span>
      </a>
    ))}
  </div>
);
const STORES = [["steam", "Steam", "Games, hours, achievements"], ["xbox", "Xbox", "Games, achievements"], ["playstation", "PlayStation", "Trophy titles"], ["gog", "GOG", "Games owned"], ["epic", "Epic Games", "Games owned"]] as const;

export default async function Premiere() {
  const d = await getPremiere();
  return (
    <Session>
      <div className="P">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d.menus)} />
        <main id="main">
          <h1 className="sr">TechPlay: gaming news, reviews, release dates and one library for everything you play</h1>
          <section aria-label="Today" className="top">
            <HeroFrame slides={d.slides} />
            <HeroPhone slides={d.slides} />
            <FirstSteps />
            <div className="col">
              <section className="wire" aria-labelledby="h-wire">
                <div className="hd"><h2 id="h-wire">Latest</h2></div>
                {d.wire.length > 0 ? <Latest items={d.wire} /> : <p className="wire__none">The latest stories did not load. <a href={`${SITE}/news`}>Open News</a></p>}
              </section>
            </div>
          </section>

          <aside className="wrap ad adb" aria-label="Advertisement, top"><DisplayAd slim /></aside>

          {d.releases.length > 0 && <Releases items={d.releases} />}

          <section className="lib lib--tiles" id="library" aria-labelledby="h-lib">
            <div className="wrap lm">
              <div className="lm__top">
                <div className="lx__say">
                  <h2 id="h-lib"><span className="for-guest">Keep your games in one library</span><LibTitle /></h2>
                  <p className="for-guest">Link Steam and your games and hours come across. Add other stores for what they share. It&rsquo;s free.</p>
                  <LibMine />
                </div>
                <div className="lm__cta">
                  <div className="lib__cta for-guest"><a className="pill" href={`${SITE}/register`}>Start your library<span className="disc" aria-hidden="true" /></a><a className="lnk" href={`${SITE}/login`}>Sign in</a></div>
                  <LibGo />
                </div>
              </div>
              <ul className="stores stores--big">
                {STORES.map(([k, n, x]) => <li key={k} className={`is-${k}`}><Glyph n={k} /><b>{n}</b><small>{x}</small><span aria-hidden="true"><Glyph n={k} /></span></li>)}
              </ul>
            </div>
          </section>

          {d.reviews.length > 0 && <section className="band band--rv" id="reviews" aria-labelledby="h-rv" style={d.reviewTint ? { ["--rt" as string]: d.reviewTint } : undefined}><div className="wrap">
            <div className="hd">
              <h2 id="h-rv">Reviews</h2>
            </div>
            <Reviews items={d.reviews} />
          </div></section>}

          <aside className="wrap ad" aria-label="Advertisement"><DisplayAd /></aside>

          <section className="band band--hub" id="hub" aria-labelledby="h-hub"><div className="wrap">
            <div className="hd"><h2 id="h-hub">Hubs and tools</h2></div>
            <ol className="ctg" aria-label="Hubs and tools">
              {d.tools.map((t) => <li key={t.key}><a href={`${SITE}${t.href}`}><span className="ctg__l"><span className="ctg__p"><img src={toolArt(t.key)} alt="" loading="lazy" /></span><span className="ctg__x"><b>{t.name}</b><small>{t.line}</small></span></span></a></li>)}
            </ol>
          </div></section>

          <section className="band band--mix" id="browse" aria-labelledby="h-br"><div className="wrap">
            <div className="hd">
              <h2 id="h-br">Browse {d.count > 0 ? `${d.count.toLocaleString("en-GB")} games` : "games"}</h2>
              <SearchTrigger className="find" label="Search any game" />
            </div>
            <Browse genres={d.genres} />
          </div></section>

          <section className="band band--com" id="com" aria-labelledby="h-com"><div className="wrap">
            <div className="hd">
              <h2 id="h-com">Community</h2>
            </div>
            <Community players={d.players} discord={d.discord} />
          </div></section>

          <aside className="wrap ad" aria-label="Advertisement, middle"><DisplayAd /></aside>

          {d.hardware.length > 0 && <section className="band band--hw" id="hardware" aria-labelledby="h-hw"><div className="wrap">
            <div className="hd"><h2 id="h-hw">Hardware</h2></div>
            <Latest items={d.hardware} row />
          </div></section>}

          {d.guideSets.length > 0 && <section className="band band--gd" id="guides" aria-labelledby="h-gd"><div className="wrap">
            <div className="hd"><h2 id="h-gd">Guides</h2></div>
            <Guides sets={d.guideSets} />
          </div></section>}

          <aside className="wrap ad" aria-label="Advertisement, lower"><DisplayAd /></aside>
        </main>
        <Foot wide />
        <TabBar />
        <SearchDialog />
        <Motion />
      </div>
    </Session>
  );
}
