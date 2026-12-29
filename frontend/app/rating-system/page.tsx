import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { getReviews } from "@/lib/premiere";
import { word } from "@/lib/format";
import { RULES } from "../_company/copy";
import { Btn, Chip, Head, Hero, Motion, Nav, Pill, Touch, rv } from "../_company/Kit";

export const generateMetadata = () => generatePageMetadata("/rating-system", { title: "How We Score Games", description: "What every TechPlay score from 1 to 10 means, the five things each review is scored on, and who decides the final number." });

/* How we score, in the About page's language. The final score is worked out the way the admin works it out (ReviewResource: the
   average of the five pillars, to one decimal), and the bands' names are lib/format's `word`, the same the reviews print. Each band
   is drawn with the site's red score disc and a ruler of ten cells that lights the scores it covers. */
const SCORES: [string, string, number, number, string][] = [
  ["10", "Masterpiece", 10, 10, "As good as games get. No game is without flaws, but we would recommend this one to anybody."],
  ["9", "Amazing", 9, 9, "Outstanding, with flaws too small to get in the way. Play it even if the genre is not usually yours."],
  ["8", "Great", 8, 8, "A very good game that is worth your time and your money. Something keeps it just short of the best."],
  ["7", "Good", 7, 7, "Solid and enjoyable. Fans of the genre will be happy, while others may notice the rough edges."],
  ["5–6", "Average", 5, 6, "It works, but little of it stays with you. Wait for a sale, unless the subject is your thing."],
  ["1–4", "Poor", 1, 4, "Serious problems with the design, the technology or both. We do not recommend it."],
];
const PILLARS: [string, string, string][] = [
  ["pad", "Gameplay", "Mechanics, controls and how it feels to play."],
  ["image", "Visuals", "Art direction, detail and polish."],
  ["sound", "Audio", "Sound, music and voice acting."],
  ["book", "Narrative", "Story, pacing and characters."],
  ["loop", "Replayability", "Length, variety and reasons to come back."],
];
const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default async function Page() {
  const d = await getReviews();
  /* the portal's latest reviews, best score first, as the front page orders them */
  const latest = d.filter((r) => r.art?.src).slice(0, 4);
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="How we review" title="Our Rating System" lede="What each score means, how we arrive at it and who decides." art={{ src: "/about/p-rating.webp", alt: "A ruler numbered one to ten with a red score disc marked 10 on its end, and two more discs marked 8 and 6", w: 2400, h: 900 }} />
        <Nav items={[["The scale", "#scale"], ["How a score is made", "#pillars"], ...(latest.length ? [["Recent scores", "#latest"] as [string, string]] : []), ["Who decides", "#rules"], ["Read the reviews", "#contact"]]} />

        {/* ---- the scale ---- */}
        <section className="wrap cpg__sec" id="scale">
          <Head eye="The scale" title="One scale, six bands" lede="Every game review ends on a number from 1 to 10. A score with a decimal belongs to the band of its whole number, so 8.4 is Great." />
          <ol className="cpg__scale" {...rv(60)}>
            {SCORES.map(([n, name, from, to, text]) => (
              <li key={n}>
                <span className="sc"><b>{n}</b></span>
                <div><h3>{name}</h3><p>{text}</p></div>
                <div className="cpg__ten" aria-hidden="true">{TEN.map((k) => <i key={k} className={k >= from && k <= to ? "is-on" : undefined}>{k}</i>)}</div>
              </li>
            ))}
          </ol>
        </section>

        {/* ---- the five pillars ---- */}
        <section className="abt__band" id="pillars">
          <div className="wrap cpg__sec">
            <Head eye="How a score is made" title="Five things, one average" lede="The reviewer gives each of these a score from 1 to 10. The number at the end of the review is their average, to one decimal. It is one person’s judgement, so every review carries its writer’s name." />
            <ul className="cpg__tiles cpg__tiles--5" style={{ ["--n" as string]: 5 }}>
              {PILLARS.map(([icon, name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><Chip n={icon} /><h3>{name}</h3><p>{text}</p></div></li>)}
            </ul>
          </div>
        </section>

        {/* ---- the scale at work: real reviews, real scores ---- */}
        {latest.length > 0 && (
          <section className="wrap cpg__sec" id="latest">
            <Head eye="Recent scores" title="The scale at work">
              <Btn to={["All reviews", "/reviews"]} />
            </Head>
            <ul className="cpg__rvs">
              {latest.map((r, i) => (
                <li key={r.url} {...rv(i * 50)}>
                  <a className="cpg__rv" href={r.url}>
                    <figure><img src={r.art.src} alt="" loading="lazy" referrerPolicy="no-referrer" /><span className="sc"><b>{r.score.toFixed(1)}</b></span></figure>
                    <div><span className="cpg__k">{word(r.score)}</span><h3>{r.game}</h3>{r.author && <small>Reviewed by {r.author}</small>}</div>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ---- who decides the score: About's three rules, word for word ---- */}
        <section className={latest.length ? "abt__band" : "wrap abt__edit"} id="rules">
          <div className={latest.length ? "wrap abt__edit" : undefined}>
            <div className="abt__hd" {...rv()}>
              <h2>Who decides the score</h2>
              <Btn to={["About TechPlay", "/about#editorial"]} />
            </div>
            <div className="abt__code" {...rv(60)}>
              <ul className="abt__three">
                {RULES.map((r) => <li key={r.name}><Chip n={r.icon} /><h3>{r.name}</h3><p>{r.text}</p></li>)}
              </ul>
            </div>
          </div>
        </section>

        <Touch eye="Reviews" head="Read the latest reviews">
          <Pill to={["All reviews", "/reviews"]} />
          <Btn to={["Ask the editors", "mailto:redakcija@techplay.gg"]} />
        </Touch>
        <Motion />
      </main>
    </Shell>
  );
}
