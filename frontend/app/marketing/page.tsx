import { generatePageMetadata } from "@/lib/seo";
import type { CSSProperties } from "react";
import { Shell } from "../studios/Shell";
import { getStaff } from "../legal/data";
import { RULES } from "../_company/copy";
import { Btn, Chip, Head, Hero, Motion, Nav, Pill, Touch, amp, nf, rv } from "../_company/Kit";

export const generateMetadata = () => generatePageMetadata("/marketing", { title: "Advertise with us", description: "Advertise on TechPlay — display units, sponsored coverage and giveaways, with editorial kept independent. Rates and formats on request." });

/* Advertise, in the About page's language. Every claim is the live page's own (MarketingClient.tsx): the two paragraphs, the four
   audience cards (which say only what is known, since the live page dropped figures nobody could source), the four units with
   their sizes, the three things beyond a banner and the closing words. The counted figures are the server's (/staff). What is
   added: the units drawn to scale, and what to put in a brief, which is guidance for the reader and claims nothing about us. */
const MAIL = "marketing@techplay.gg";
const AUDIENCE: [string, string, string, string][] = [
  ["users", "Gamers who read", "Long-form", "Deep dives and reviews, not headline scrolling"],
  ["globe", "Global reach", "Worldwide", "Balkans-founded, US and EU audience"],
  ["cpu", "Hardware enthusiasts", "PC & console", "People who research before they buy"],
  ["cart", "Active buyers", "High intent", "They come to decide, not to browse"],
];
/* name, size, the live line, width against the billboard's 970, shape */
const UNITS: [string, string, string, string, number, string][] = [
  ["bb", "Billboard / Skin", "970×250 + background", "The top of the homepage, plus a background wrap. One advertiser at a time.", 1, "970 / 250"],
  ["lb", "Leaderboard", "728×90", "Runs across the site. The standard unit, and the easiest to plan around.", 728 / 970, "728 / 90"],
  ["mr", "Medium Rectangle", "300×250", "In the sidebar and inside articles, where readers are already stopped.", 300 / 970, "300 / 250"],
  ["ms", "Mobile Sticky", "320×50 / 320×100", "Fixed to the foot of the screen on phones, where most of our traffic is.", 320 / 970, "320 / 50"],
];
const BEYOND: [string, string, string][] = [
  ["paper", "Brand Storytelling", "Announcements written up properly and labelled as sponsored. We will say what a product does; we will not say it is good."],
  ["video", "Video & Social", "Short-form video and social posts, produced with you and published on our channels."],
  ["gift", "Giveaways", "You supply the keys or hardware, we run the entry, the draw and the winner contact."],
];
const BRIEF: [string, string][] = [
  ["What you are launching", "The game, the hardware or the service, and the date it goes public."],
  ["What it should achieve", "Reach, sales, sign-ups or wishlists. One main goal makes a clearer plan."],
  ["Your budget", "A range is enough to start. It decides which formats are worth proposing."],
  ["The formats you have in mind", "Display, a sponsored story, video, a giveaway, or a mix of them."],
];

export default async function Page() {
  const { team, figures: f } = await getStaff();
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="Advertise" title="Advertising & Partnerships" lede="Display, sponsored coverage and giveaways — with editorial kept separate from all of it." art={{ src: "/about/p-ads.webp", alt: "A dark page layout with the billboard, leaderboard and rectangle ad plates in their places, and a phone with the sticky unit", w: 2400, h: 900 }} />
        <Nav items={[["Why TechPlay", "#why"], ["The audience", "#audience"], ["Ad formats", "#units"], ["Beyond the banner", "#beyond"], ["Your brief", "#brief"], ["Editorial rules", "#rules"], ["Get a quote", "#contact"]]} />

        {/* ---- more than impressions: the live page's two paragraphs, and what the site counts ---- */}
        <section className="wrap cpg__sec" id="why">
          <div className="cpg__split">
            <div {...rv()}>
              <p className="abt__eye">Why TechPlay</p>
              <h2>More than impressions</h2>
              <p>TechPlay isn&apos;t just another content farm. We&apos;re a community-driven hub where gamers come for deep dives, honest reviews, and tech analysis.</p>
              <p>When you advertise with us, you&apos;re not just buying pixels — you&apos;re starting a conversation with an audience that actually listens, researches, and invests in their setup.</p>
              <div className="abt__acts"><Pill to={["Get a quote", `mailto:${MAIL}`]} /><Btn to={["See the formats", "#units"]} /></div>
            </div>
            {f && (
              <div className="cpg__facts" {...rv(80)}>
                <dl>
                  <div><dt>Published articles</dt><dd>{nf(f.articles)}</dd></div>
                  <div><dt>Writers on the masthead</dt><dd>{nf(team.length)}</dd></div>
                  <div><dt>Games in the database</dt><dd>{nf(f.games)}</dd></div>
                  <div><dt>Studios and publishers</dt><dd>{nf(f.studios)}</dd></div>
                </dl>
                <p>What your campaign stands next to. These four are counted by the site itself.</p>
              </div>
            )}
          </div>
        </section>

        {/* ---- who reads TechPlay ---- */}
        <section className="abt__band" id="audience">
          <div className="wrap cpg__sec">
            <Head eye="The audience" title="Who reads TechPlay" lede="We say what we know about our readers and nothing we cannot source. Rates and formats on request." />
            <ul className="cpg__tiles" style={{ "--n": 4 } as CSSProperties}>
              {AUDIENCE.map(([icon, k, big, note], i) => <li key={k} {...rv(i * 50)}><div className="cpg__tile"><Chip n={icon} /><span className="cpg__k">{k}</span><b className="cpg__big">{amp(big)}</b><p>{note}</p></div></li>)}
            </ul>
          </div>
        </section>

        {/* ---- the four units, to one scale, and where each sits ---- */}
        <section className="wrap cpg__sec" id="units">
          <Head eye="Ad formats" title="Standard advertising units" lede="IAB standard units. We cap density per page rather than filling every slot available." />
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
              <p className="cpg__fine">A desktop page on the left, a phone on the right. The unit cards beside this are drawn to one scale.</p>
            </figure>
          </div>
        </section>

        {/* ---- beyond the banner ---- */}
        <section className="abt__band" id="beyond">
          <div className="wrap cpg__sec">
            <Head eye="Partnerships" title="Beyond the banner" lede="When a banner is not the right shape for what you are launching." />
            <ul className="cpg__tiles">
              {BEYOND.map(([icon, name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><Chip n={icon} /><h3>{amp(name)}</h3><p>{text}</p></div></li>)}
            </ul>
          </div>
        </section>

        {/* ---- what to put in a brief ---- */}
        <section className="wrap cpg__sec" id="brief">
          <Head eye="Your brief" title="What to put in your brief" lede="Every campaign is planned from what you send us. Four things make our first reply a useful one.">
            <Btn to={["Write to marketing", `mailto:${MAIL}`]} />
          </Head>
          <ul className="cpg__tiles" style={{ "--n": 4 } as CSSProperties}>
            {BRIEF.map(([name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><span className="cpg__n">{String(i + 1).padStart(2, "0")}</span><h3>{name}</h3><p>{text}</p></div></li>)}
          </ul>
        </section>

        {/* ---- what a campaign does not buy: About's three rules, word for word ---- */}
        <section className="abt__band" id="rules">
          <div className="wrap abt__edit">
            <div className="abt__hd" {...rv()}>
              <h2>Editorial stays separate</h2>
              <Btn to={["How we rate games", "/rating-system"]} />
            </div>
            <div className="abt__code" {...rv(60)}>
              <ul className="abt__three">
                {RULES.map((r) => <li key={r.name}><Chip n={r.icon} /><h3>{r.name}</h3><p>{r.text}</p></li>)}
              </ul>
              <ul className="abt__two">
                <li><div><h3>Sponsored coverage</h3><p>Announcements written up properly and labelled as sponsored. We will say what a product does; we will not say it is good.</p></div></li>
                <li><div><h3>A separate desk</h3><p>Advertising, sponsorships and partnerships. Handled separately from editorial.</p></div><Btn to={["About TechPlay", "/about#editorial"]} /></li>
              </ul>
            </div>
          </div>
        </section>

        <Touch eye="Get a quote" head="Let’s talk business" text="We don’t do “one size fits all” pricing. Every campaign is unique. Tell us your budget and goals, and we’ll craft a plan that works." note="Agency? Ask for our agency rate card.">
          <Pill to={[MAIL, `mailto:${MAIL}`]} />
          <Btn to={["Contact page", "/contact"]} />
        </Touch>
        <Motion />
      </main>
    </Shell>
  );
}
