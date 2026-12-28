import type { CSSProperties } from "react";
import { DisplayAd } from "@/components/ads/AdSense";
import { notFound, permanentRedirect } from "next/navigation";
import "../premiere/premiere.css";
import "../premiere/head.css";
import "./article.css";
import "../premiere/home.css";
import "./story.css";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session, Track } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { Glyph } from "@/components/Glyph";
import { Icon } from "@/components/ui";
import { getMenus, ground, PNAV, SITE } from "@/lib/premiere";
import { vivid } from "@/lib/game";
import { getArticle, player } from "@/lib/article";
import { Film, Helpful, InText, Library, Tools, Zoom } from "./Bits";
import { Contents } from "./Contents";
import { Ld } from "@/components/Ld";
import { Thread } from "@/components/Thread";
import { shot } from "@/lib/shot";
import { Verdict as Rating } from "../games/Verdict";

/* The article page, built from the front page's parts (2026-12-23; "Dosje" chosen by the owner the same day).
   The top is the front page's frame: the picture, and beside it the card of the game the story is about, on the game's own colour
   (a story without a game keeps the stories to read next there); under them the plate with the headline, the standfirst, the score
   as the front page's stamp and a bar with the author and the actions.
   Under the top: the text as wide as the picture, the verdict as a stamp card, the contents on the story's colour with the row
   the reader is on in white, the author on the colour of their own picture, the conversation. Every word and number is the portal's own. */
type A = NonNullable<Awaited<ReturnType<typeof getArticle>>>;
type Rel = { title: string; img: string; href: string; label: string; field: string };

const css = (o: Record<string, string>) => o as CSSProperties;
const Ava = ({ a, s }: { a: A["author"]; s: number }) => (a.avatar ? <img src={shot(a.avatar, 128)} alt="" width={s} height={s} loading="lazy" /> : <i aria-hidden="true">{a.initials}</i>);
const Bar = ({ v }: { v: number }) => <span className="sybar" aria-hidden="true"><i style={{ width: `${Math.min(100, v * 10)}%` }} /></span>;

/* who wrote it, where it is filed, when, how long it reads; a guide also says how hard it is */
const By = ({ a }: { a: A }) => (
  <p className="syby">
    <a className="syby__p" href={a.author.href} tabIndex={-1} aria-hidden="true"><Ava a={a.author} s={40} /></a>
    <span className="syby__x">
      <a href={a.author.href}><b>{a.author.name}</b></a>
      <small>
        <time dateTime={a.iso}>{a.date}</time>
        <span>{a.read}</span>
        {a.level > 0 && <span className="sylv"><span aria-hidden="true">{[1, 2, 3].map((k) => <i key={k} className={k <= a.level ? "on" : undefined} />)}</span>{a.difficulty}</span>}
      </small>
    </span>
  </p>
);
const Crumb = ({ a }: { a: A }) => (
  <nav className="sycr" aria-label="Breadcrumb"><a href={a.sectionHref}>{a.section}</a>{a.category && a.category !== a.section && <span>{a.category}</span>}</nav>
);
/* a review's score, the site's red disc; it leads to the verdict */
const Stamp = ({ a }: { a: A }) => (a.score == null ? null : (
  <a className="syst" href="#h-vd" aria-label={`${a.score.toFixed(1)} out of 10, ${a.word}. Read the verdict`}>
    <span className="sc syst__d" aria-hidden="true"><b>{a.score.toFixed(1)}</b></span>
    <span className="syst__x" aria-hidden="true"><b>{a.word}</b><small>Read the verdict</small></span>
  </a>
));
const size = (t: string) => (t.length > 60 ? "long" : t.length <= 28 ? "short" : undefined);

/* the card that stands beside the picture in the frame; it keeps to the facts, the game's links stand beside the text */
function Facts({ a, field }: { a: A; field: string }) {
  const g = a.game!;
  const dev = g.studios.find((x: any) => x.role === "developer") ?? g.studios[0], pub = g.studios.find((x: any) => x !== dev);
  return (
    <section className="sygc syh__card" style={css({ "--c": field })} aria-label={`About ${g.name}`}>
      <a className="sygc__p" href={`${SITE}/games/${g.slug}`} aria-label={`${g.name} game page`}><img src={g.still ?? g.cover} alt="" loading="lazy" referrerPolicy="no-referrer" /></a>
      <div className="sygc__x">
        <h2><a href={`${SITE}/games/${g.slug}`}>{g.name}</a></h2>
        <dl>
          {dev && <div><dt>Developer</dt><dd><a href={`${SITE}/studios/${dev.slug}`}>{dev.name}</a></dd></div>}
          {pub && <div><dt>Publisher</dt><dd><a href={`${SITE}/studios/${pub.slug}`}>{pub.name}</a></dd></div>}
          {g.released && <div><dt>{g.upcoming ? "Out" : "Released"}</dt><dd>{g.released}</dd></div>}
          {g.plats.length > 0 && <div><dt>On</dt><dd>{g.plats.join(", ")}</dd></div>}
          {g.genres.length > 0 && <div><dt>Genre</dt><dd>{g.genres.join(", ")}</dd></div>}
          {a.score != null && <div><dt>Our score</dt><dd>{a.score.toFixed(1)}, {a.word}</dd></div>}
          {g.oc && <div><dt>OpenCritic</dt><dd>{g.oc.score}, {g.oc.tier}</dd></div>}
        </dl>
        <div className="sygc__a">{g.upcoming ? <Track slug={g.slug} name={g.name} /> : <Library slug={g.slug} name={g.name} />}<a className="btn" href={`${SITE}/games/${g.slug}`}>Game page</a></div>
      </div>
    </section>
  );
}
/* when the game's card stands in the frame, its tool and its other stories keep their place beside the text */
function More({ a }: { a: A }) {
  const g = a.game!;
  if (!g.tool && a.more.length === 0) return null;
  return (
    <section className="symo" aria-labelledby="h-mo">
      <h2 id="h-mo">More on {g.name}</h2>
      {g.tool && <a className="sygc__t" href={SITE + g.tool.href}><img src={g.tool.art} alt="" width={96} height={64} loading="lazy" /><span><b>{g.tool.name}</b><small>{g.tool.sub}</small></span></a>}
      {a.more.length > 0 && <div className="sygc__m">{a.more.map((m: any) => <a key={m.href} href={m.href}>{m.title}</a>)}</div>}
    </section>
  );
}

const HW: [string, string, string][] = [["Tech News", "/hardware/news", "Tech News"], ["Reviews", "/hardware/reviews", "Reviews"], ["Benchmarks", "/hardware/benchmarks", ""], ["Hardware guides", "/hardware/guides", ""]];
const Topic = ({ a }: { a: A }) => (
  <section className="sytp" aria-labelledby="h-tp">
    <h2 id="h-tp">Hardware</h2>
    <p>{a.hw!.line}</p>
    <nav aria-label="Hardware sections">{HW.map(([l, h, c]) => <a key={h} href={h} aria-current={c && c === a.hw!.category ? "true" : undefined}>{l}</a>)}</nav>
  </section>
);

const Steps = ({ a }: { a: A }) => (a.steps.length === 0 ? null : (
  <section className="sstp" aria-labelledby="h-sx">
    <h2 id="h-sx">Step by step</h2>
    <ol>{a.steps.map((s: any, i: number) => <li key={i}>{s.title && <h3>{s.title}</h3>}{s.description && <div dangerouslySetInnerHTML={{ __html: s.description }} />}{s.image && <img src={shot(s.image, 1080)} alt={s.title ? `${s.title}, screenshot` : `Step ${i + 1}`} loading="lazy" />}</li>)}</ol>
  </section>
));

/* The verdict is the front page's stamp: the score on the red disc, the word large, on the colour of the review's picture */
function Verdict({ a, field }: { a: A; field: string }) {
  const v = a.verdict;
  if (!v) return null;
  const g = a.game;
  return (
    <section className="syvd" style={css({ "--c": field })} aria-labelledby="h-vd">
      <div className="syvd__top">
        <span className="sc syvd__disc" aria-hidden="true"><b>{a.score!.toFixed(1)}</b></span>
        <div>
          <h2 id="h-vd"><span className="sr">Our verdict: {a.score!.toFixed(1)} out of 10, </span>{a.word}</h2>
          {v.cta && <p className="syvd__cta">{v.cta}</p>}
          {v.conclusion && <p className="syvd__say">{v.conclusion}</p>}
        </div>
      </div>
      {(v.ratings.length > 0 || v.pros.length > 0 || v.cons.length > 0) && (
        <div className="syvd__in">
          {v.ratings.length > 0 && <dl className="syvd__r">{v.ratings.map(([k, n]) => <div key={k}><dt>{k}</dt><dd>{n}</dd><Bar v={n} /></div>)}</dl>}
          {(v.pros.length > 0 || v.cons.length > 0) && (
            <div className="syvd__pc">
              {v.pros.length > 0 && <div><h3>Good</h3><ul>{v.pros.map((p: string) => <li key={p}>{p}</li>)}</ul></div>}
              {v.cons.length > 0 && <div><h3>Not so good</h3><ul className="neg">{v.cons.map((p: string) => <li key={p}>{p}</li>)}</ul></div>}
            </div>
          )}
        </div>
      )}
      {g && (
        <div className="syvd__in syvd__cmp">
          <div>
            <h3>How the scores compare</h3>
            <dl className="syvd__r">
              <div><dt>TechPlay</dt><dd>{a.score!.toFixed(1)}</dd><Bar v={a.score!} /></div>
              {g.oc && <div><dt>OpenCritic, {g.oc.tier}</dt><dd>{(g.oc.score / 10).toFixed(1)}</dd><Bar v={g.oc.score / 10} /></div>}
            </dl>
          </div>
          <div className="syvd__you"><h3>What do you think?</h3><Rating g={{ slug: g.slug, name: g.name, cover: g.cover }} compact /></div>
        </div>
      )}
    </section>
  );
}

/* who wrote it: a card on the colour of the author's own picture, in the plate's shape (the words, then a darker bar) */
const Author = ({ a, field }: { a: A; field: string }) => (
  <section className="syau" style={field ? css({ "--c": field }) : undefined} aria-label="About the author">
    <div className="syau__top">
      <a className="syau__p" href={a.author.href} tabIndex={-1} aria-hidden="true"><Ava a={a.author} s={96} /></a>
      <div className="syau__x">
        <p>Written by</p>
        <h2><a href={a.author.href}>{a.author.name}</a></h2>
        {a.author.bio && <p className="syau__b">{a.author.bio}</p>}
      </div>
      <a className="pill syau__all" href={a.author.href}>All articles<span className="disc" aria-hidden="true" /></a>
    </div>
    <p className="syau__f"><span>Follow TechPlay</span><a className="btn" href="https://www.google.com/preferences/source?q=techplay.gg" rel="noopener noreferrer"><Icon n="news" />Google News</a><a className="btn" href="https://discord.gg/wPQG9gUMXH"><Glyph n="discord" />Discord</a></p>
  </section>
);

export async function StoryView({ slug, kind }: { slug: string; kind: string }) {
  const a = await getArticle(slug, kind);
  if (!a) notFound();
  /* the right article under the wrong section: send the reader, and Google, to its own address */
  if (a.kind !== kind) permanentRedirect(`${a.sectionHref}/${slug}`);
  const d = await getMenus();
  const g = a.game;
  /* the story's own colour, as on the front page: amb is the field the top stands on, field the ground of its cards */
  const amb = await vivid(a.art ?? ""), field = ground(amb);
  const gField = g ? ground(await vivid(g.still ?? g.cover ?? "")) : "";
  const aField = a.author.avatar ? ground(await vivid(a.author.avatar)) : "";
  const related: Rel[] = await Promise.all(a.related.filter((r: any) => r.img).map(async (r: any) => ({ ...r, field: ground(await vivid(r.img)), label: a.form === "guide" ? "Guide" : /^\/reviews\//.test(r.href) ? "Review" : /^\/hardware\//.test(r.href) ? "Hardware" : "News" })));
  /* a story without a game keeps the stories to read next beside the picture; they need a full column: three at least */
  const side = !g && related.length >= 3;
  const talk = a.comments.reduce((n, c) => n + 1 + (c.replies?.length ?? 0), 0);
  const pic = <img src={shot(a.art, 1200)} alt={a.artAlt} width={a.artW} height={a.artH} fetchPriority="high" />;
  const contents = a.form !== "news" && a.toc.length > 2;
  return (
    <Session>
      <Ld of={a.ld} />
      <div className={`P sty sty--${a.form}`} style={css({ "--amb": amb, "--c": field })}>
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main">
          <div className="syv">
            <article>
              <header className={g ? "syh syh--game" : side ? "syh syh--list" : "syh"}>
                <div className="wrap syh__in">
                  <figure className="syh__stage">{pic}{a.video && <Film href={a.video} src={player(a.video, true)} title={a.title} />}</figure>
                  {side && (
                    <nav className="syh__list" aria-labelledby="h-kra">
                      <h2 id="h-kra">Keep reading</h2>
                      {related.slice(0, 4).map((r) => <a className="syh__row" key={r.href} href={r.href}><span className="syh__t"><img src={shot(r.img, 256)} alt="" loading="lazy" /></span><span><small>{r.label}</small><b>{r.title}</b></span></a>)}
                    </nav>
                  )}
                  {g && <Facts a={a} field={gField} />}
                  <div className="sypl">
                    <div className="sypl__top">
                      <div className="sypl__say">
                        <Crumb a={a} />
                        <h1 className={size(a.title)}>{a.title}</h1>
                        {a.dek && <p className="sypl__dek">{a.dek}</p>}
                      </div>
                      <Stamp a={a} />
                    </div>
                    <div className="sypl__bar">
                      <By a={a} />
                      <div className="sypl__act">
                        <a className="btn sytk" href="#h-cm">{talk > 0 ? `${talk} comment${talk === 1 ? "" : "s"}` : "Comment"}</a>
                        <Tools slug={a.slug} url={a.url} title={a.title} track={a.kind !== "guides"} />
                      </div>
                    </div>
                  </div>
                </div>
              </header>

              <div className="wrap syg">
                <div className="syg__m">
                  <div className="prose" data-size="1" dangerouslySetInnerHTML={{ __html: a.html }} />
                  <InText />
                  <Steps a={a} />
                  <Verdict a={a} field={field} />
                  {a.form === "guide" && <Helpful slug={a.slug} />}
                  <aside className="ad syad" aria-label="Advertisement, after the article"><DisplayAd /></aside>
                </div>
                <aside className="syg__s" aria-label="About this article">
                  {g ? <More a={a} /> : a.hw && <Topic a={a} />}
                  <div className="syg__k">
                    {contents && <Contents items={a.toc} slug={a.slug} check={a.form === "guide"} />}
                    <div className="ad symp"><DisplayAd /></div>
                  </div>
                </aside>
                <div className="syg__e">
                  <Author a={a} field={aField} />
                  <Thread id="h-cm" from="article" on={{ type: a.kind === "guides" ? "guide" : a.kind === "reviews" ? "review" : "article", id: a.id }} empty="No comments yet. Be the first to say what you think." items={a.comments} />
                </div>
              </div>
            </article>
            {related.length > 0 && (
              <section className={side ? "wrap syk syk--top" : "wrap syk"} aria-labelledby="h-kr">
                <div className="hd"><h2 id="h-kr">Keep reading</h2></div>
                <div className={`lte lte--row syk__g syk__g--${Math.min(4, related.length)}`}>
                  {related.slice(0, 4).map((r) => (
                    <a className="lte__c" key={r.href} href={r.href} style={css({ "--c": r.field })}>
                      <span className="lte__p"><img src={shot(r.img, 640)} alt="" loading="lazy" /></span>
                      <span className="lte__x"><small className="lte__k"><strong>{r.label}</strong></small><b>{r.title}</b></span>
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
        <Zoom />
      </div>
    </Session>
  );
}
