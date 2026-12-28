import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { getReviews } from "@/lib/premiere";
import { RULES } from "../_company/copy";
import { Btn, Chip, Head, Hero, Motion, Nav, Pill, Touch, rv } from "../_company/Kit";

export const generateMetadata = () => generatePageMetadata("/rating-system", { title: "Rating System", description: "How TechPlay rates games and hardware — our scoring criteria explained." });

/* How we score, in the About page's language. The scale's six bands, the five pillars, the paragraph and the note are the live
   page's words (RatingSystemClient.tsx). Each band is drawn with the site's red score disc and a ruler of ten cells that lights
   the scores it covers, so "1–4" visibly takes four steps and "10" one. The newest reviews stand under it with their real
   scores; the word beside each is the one the live review page gives that score (ReviewSidebar's tiers). */
const SCORES: [string, string, number, number, string][] = [
  ["10", "Masterpiece", 10, 10, "Defining moments in gaming history. Essential for everyone. While not technically 'perfect', it represents the absolute peak of the medium."],
  ["9", "Amazing", 9, 9, "An exceptional experience with only minor flaws that don't hinder overall enjoyment. A must-play title."],
  ["8", "Great", 8, 8, "A very good game worth your time and money. Accomplishes its goals with style but may lack that final spark of genius."],
  ["7", "Good", 7, 7, "A solid experience. Fans of the genre will essentially enjoy it, despite a lack of polish or innovation."],
  ["5–6", "Average", 5, 6, "It works, but fails to leave a lasting impression. Functionally competent but creatively stagnant."],
  ["1–4", "Poor / Broken", 1, 4, "Ranges from 'needs major work' to 'fundamentally broken'. Avoid unless you have a specific morbid curiosity."],
];
const PILLARS: [string, string, string][] = [
  ["pad", "Gameplay", "Mechanics, controls, and game feel."],
  ["image", "Visuals", "Art direction, fidelity, and polish."],
  ["sound", "Audio", "Sound design, music score, acting."],
  ["book", "Narrative", "Story, pacing, and characters."],
  ["loop", "Replayability", "Value, longevity, and endgame."],
];
/* the live review page's own names for a score */
const band = (s: number) => (s >= 10 ? "Masterpiece" : s >= 9 ? "Amazing" : s >= 8 ? "Great" : s >= 7 ? "Good" : s >= 5 ? "Average" : "Poor");
const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default async function Page() {
  const d = await getReviews();
  /* the portal's latest reviews, best score first, as the front page orders them */
  const latest = d.filter((r) => r.art?.src).slice(0, 4);
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="How we review" title="Our Rating System" lede="Transparency in how we play, test, and score the games you love." art={{ src: "/about/p-rating.webp", alt: "A ruler numbered one to ten with a red score disc marked 10 on its end, and two more discs marked 8 and 6", w: 2400, h: 900 }} />
        <Nav items={[["The idea", "#idea"], ["The scale", "#scale"], ["The five pillars", "#pillars"], ...(latest.length ? [["The scale at work", "#latest"] as [string, string]] : []), ["Who decides", "#rules"], ["Read the reviews", "#contact"]]} />

        <section className="wrap cpg__sec" id="idea">
          <Head eye="The idea" title="More than just a number" lede={<>We don&apos;t use complicated algorithms. Our 1–10 scale represents a gut check backed by rigorous analysis. It&apos;s about the <strong>experience</strong>, not just the technicalities.</>} />
          <div className="cpg__note" {...rv(60)}><Chip n="user" /><p><strong>Note:</strong> reviews reflect the subjective experience of the reviewer.</p></div>
        </section>

        {/* ---- the scale ---- */}
        <section className="abt__band" id="scale">
          <div className="wrap cpg__sec">
            <Head eye="The scale" title="One scale, six bands" lede="Every review ends on one number from 1 to 10. This is what each of them means." />
            <ol className="cpg__scale" {...rv(60)}>
              {SCORES.map(([n, name, from, to, text]) => (
                <li key={n}>
                  <span className="sc"><b>{n}</b></span>
                  <div><h3>{name}</h3><p>{text}</p></div>
                  <div className="cpg__ten" aria-hidden="true">{TEN.map((k) => <i key={k} className={k >= from && k <= to ? "is-on" : undefined}>{k}</i>)}</div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---- the five pillars ---- */}
        <section className="wrap cpg__sec" id="pillars">
          <Head eye="What we look at" title="The five pillars" lede="Every review looks at the same five things." />
          <ul className="cpg__tiles cpg__tiles--5" style={{ ["--n" as string]: 5 }}>
            {PILLARS.map(([icon, name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><Chip n={icon} /><h3>{name}</h3><p>{text}</p></div></li>)}
          </ul>
        </section>

        {/* ---- the scale at work: real reviews, real scores ---- */}
        {latest.length > 0 && (
          <section className="abt__band" id="latest">
            <div className="wrap cpg__sec">
              <Head eye="The scale at work" title="Scores we have given">
                <Btn to={["All reviews", "/reviews"]} />
              </Head>
              <ul className="cpg__rvs">
                {latest.map((r, i) => (
                  <li key={r.url} {...rv(i * 50)}>
                    <a className="cpg__rv" href={r.url}>
                      <figure><img src={r.art.src} alt="" loading="lazy" referrerPolicy="no-referrer" /><span className="sc"><b>{r.score.toFixed(1)}</b></span></figure>
                      <div><span className="cpg__k">{band(r.score)}</span><h3>{r.game}</h3>{r.author && <small>Reviewed by {r.author}</small>}</div>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ---- who decides the score: About's three rules, word for word ---- */}
        <section className={latest.length ? "wrap abt__edit" : "abt__band"} id="rules">
          <div className={latest.length ? undefined : "wrap abt__edit"}>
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
