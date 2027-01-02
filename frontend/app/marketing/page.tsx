import { generatePageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site";
import type { CSSProperties } from "react";
import { Shell } from "../studios/Shell";
import { getStaff } from "../legal/data";
import { RULES, WAYS } from "../_company/copy";
import { Btn, Head, Hero, Motion, Nav, Pill, Touch, nf, rv } from "../_company/Kit";

export const generateMetadata = () => generatePageMetadata("/marketing", { title: "Advertise with us", description: "Display ads, sponsored stories, video and giveaways on TechPlay, kept separate from what our editors write. See the formats and ask for a quote." });

/* Advertise, in the About page's language. The page says what we sell, where it stands and what it does not buy. Of the readers it
   gives one round figure, the owner's choice of 2026-12-29: visits, not people. Our own log counted 95,145 of them from 8 September to
   29 December 2026 and about 15,000 in its last 30 days, so 200,000 a year is the pace, not a total already reached, and the page
   says so. The figure is set in the admin under Settings; emptied there, its row goes away. Detailed figures go out with a quote. The counts are the server's own (/staff), the ways beyond a banner are About's
   (WAYS), and the rules are About's (RULES). */
const REASONS: [string, string][] = [
  ["News and release dates", "Announcements, studio updates and a calendar of what comes out next."],
  ["Reviews", "A score out of 10 and the reasons behind it, before readers spend their money."],
  ["Hardware", "Tests and buying advice for the gear people play on."],
  ["Games and tools", "The games database, the GTA 6 hub and the Guild Wars 2 Advisor."],
];
/* name, size, the live line, width against the billboard's 970, shape */
const UNITS: [string, string, string, string, number, string][] = [
  ["bb", "Billboard and skin", "970×250 + background", "The top of the homepage with a background around it. One advertiser at a time.", 1, "970 / 250"],
  ["lb", "Leaderboard", "728×90", "Runs across the site. The easiest size to plan around.", 728 / 970, "728 / 90"],
  ["mr", "Medium rectangle", "300×250", "Beside the text and inside articles.", 300 / 970, "300 / 250"],
  ["ms", "Mobile sticky", "320×50 / 320×100", "Fixed to the foot of the screen on phones.", 320 / 970, "320 / 50"],
];
const BRIEF: [string, string][] = [
  ["What you are launching", "The game, the hardware or the service, and the date it goes public."],
  ["What it should achieve", "Reach, sales, sign-ups or wishlists. One main goal makes for a clearer plan."],
  ["Your budget", "A range is enough to start. It decides which formats are worth proposing."],
  ["The formats you have in mind", "Display, a sponsored story, video, a giveaway, or a mix of them."],
];

export default async function Page() {
  const [{ team, figures: f }, { visits, mail: { marketing } }] = await Promise.all([getStaff(), getSite()]);
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="Advertise" title="Advertise with us" lede="Display ads, sponsored stories, video and giveaways, kept separate from what our editors write." art={{ src: "/about/p-ads.webp", alt: "A dark page layout with the billboard, leaderboard and rectangle ad plates in their places, and a phone with the sticky unit", w: 2400, h: 900 }} />
        <Nav items={[["Why TechPlay", "#why"], ["What people read", "#audience"], ["Ad formats", "#units"], ["Beyond the banner", "#beyond"], ["Your brief", "#brief"], ["Editorial rules", "#rules"], ["Get a quote", "#contact"]]} />

        {/* ---- more than impressions: the live page's two paragraphs, and what the site counts ---- */}
        <section className="wrap cpg__sec" id="why">
          <div className="cpg__split">
            <div {...rv()}>
              <p className="abt__eye">Why TechPlay</p>
              <h2>Next to work people came to read</h2>
              <p>People open TechPlay to decide what to play, what to buy and what to wait for. Your campaign stands beside the review, the release date or the game page that helps them do it.</p>
              <p>We limit how many ads a page carries, so yours has room to be seen. And because advertisers have no say in our scores, readers can trust what stands next to it.</p>
              <div className="abt__acts"><Pill to={["Get a quote", `mailto:${marketing}`]} /><Btn to={["See the formats", "#units"]} /></div>
            </div>
            {f && (
              <div className="cpg__facts" {...rv(80)}>
                <dl>
                  {visits > 0 && <div><dt>Visits a year, at our current pace</dt><dd>About {nf(visits)}</dd></div>}
                  <div><dt>Published articles</dt><dd>{nf(f.articles)}</dd></div>
                  <div><dt>Writers on the masthead</dt><dd>{nf(team.length)}</dd></div>
                  <div><dt>Games in the database</dt><dd>{nf(f.games)}</dd></div>
                  <div><dt>Studios and publishers</dt><dd>{nf(f.studios)}</dd></div>
                </dl>
                <p>Counted by the site itself.{visits > 0 && " The yearly visits are an estimate from our own log, which began in September 2026."}</p>
              </div>
            )}
          </div>
        </section>

        {/* ---- what people read ---- */}
        <section className="abt__band" id="audience">
          <div className="wrap cpg__sec">
            <Head eye="What people read" title="Four reasons people open TechPlay" lede="We put your campaign where it fits. Ask for detailed audience figures and we will send them with the quote." />
            <ul className="cpg__tiles" style={{ "--n": 4 } as CSSProperties}>
              {REASONS.map(([name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><h3>{name}</h3><p>{text}</p></div></li>)}
            </ul>
          </div>
        </section>

        {/* ---- the four units, to one scale, and where each sits ---- */}
        <section className="wrap cpg__sec" id="units">
          <Head eye="Ad formats" title="Standard ad sizes" lede="Four IAB sizes that your existing artwork probably already fits. We limit how many appear on one page." />
          <div className="cpg__ads">
            <ul className="cpg__units">
              {UNITS.map(([k, name, size, text, w, r], i) => (
                <li key={k} {...rv(i * 50)}>
                  <div className="cpg__unit">
                    <div className={`cpg__unit-fig${k === "bb" ? " is-skin" : ""}`} aria-hidden="true"><i style={{ "--w": w, "--r": r } as CSSProperties} /></div>
                    <div><h3>{name}</h3><code>{size}</code><p>{text}</p></div>
                  </div>
                </li>
              ))}
            </ul>
            <figure className="cpg__where" {...rv(120)}>
              <figcaption><span className="cpg__k">Where they sit</span></figcaption>
              <div aria-hidden="true">
                <div className="cpg__pg">
                  <b />
                  <i className="cpg__slot is-bb">Billboard 970×250</i>
                  <div className="cpg__cols">
                    <div><u className="is-pic" /><u /><u /><u /><i className="cpg__slot is-lb">Leaderboard 728×90</i><u /><u /><u /><u /></div>
                    <div><i className="cpg__slot is-mr">Rectangle<br />300×250</i><u /><u /><u /><u /></div>
                  </div>
                </div>
                <div className="cpg__ph"><u className="is-pic" /><u /><u /><u /><u /><u /><i className="cpg__slot is-ms">320×50</i></div>
              </div>
              <p className="cpg__fine">A computer on the left, a phone on the right. The four sizes are drawn to one scale.</p>
            </figure>
          </div>
        </section>

        {/* ---- beyond the banner ---- */}
        <section className="abt__band" id="beyond">
          <div className="wrap cpg__sec">
            <Head eye="Partnerships" title="Beyond the banner" lede="For launches that need more than a banner." />
            <ul className="cpg__tiles">
              {WAYS.slice(1).map(({ name, text }, i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><h3>{name}</h3><p>{text}</p></div></li>)}
            </ul>
          </div>
        </section>

        {/* ---- what to put in a brief ---- */}
        <section className="wrap cpg__sec" id="brief">
          <Head eye="Your brief" title="What to send us" lede="Tell us these four things and our first reply can already be a proposal.">
            <Btn to={["Write to marketing", `mailto:${marketing}`]} />
          </Head>
          <ul className="cpg__tiles" style={{ "--n": 4 } as CSSProperties}>
            {BRIEF.map(([name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><span className="cpg__n">{String(i + 1).padStart(2, "0")}</span><h3>{name}</h3><p>{text}</p></div></li>)}
          </ul>
        </section>

        {/* ---- what a campaign does not buy: About's three rules ---- */}
        <section className="abt__band" id="rules">
          <div className="wrap abt__edit">
            <div className="abt__hd" {...rv()}>
              <h2>What a campaign does not buy</h2>
              <Btn to={["How we rate games", "/rating-system"]} />
            </div>
            <div className="abt__code" {...rv(60)}>
              <ul className="abt__three">
                {RULES.map((r) => <li key={r.name}><h3>{r.name}</h3><p>{r.text}</p></li>)}
              </ul>
            </div>
          </div>
        </section>

        <Touch eye="Get a quote" head="Tell us what you are launching" text="Send us your goal, your dates and a rough budget. We will reply with formats, prices and a plan, normally within two working days." note="Agency? Ask for our agency rate card.">
          <Pill to={[marketing, `mailto:${marketing}`]} />
          <Btn to={["Contact page", "/contact"]} />
        </Touch>
        <Motion />
      </main>
    </Shell>
  );
}
