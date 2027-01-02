import type { CSSProperties } from "react";
import { Glyph } from "@/components/Glyph";
import { Ld } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { getSite, type Site } from "@/lib/site";
import { Shell } from "../studios/Shell";
import { NETS } from "../premiere/Foot";
import { getStaff } from "../legal/data";
import { Btn, Go, Head, Hero, Motion, Nav, Pill, Touch, nf, rv } from "../_company/Kit";
import { generatePageMetadata } from "@/lib/seo";
import { ContactForm } from "./Form";

export const generateMetadata = () => generatePageMetadata("/contact", { title: "Contact TechPlay", description: "Send a news tip, report a mistake, ask about advertising or get help with your account. We normally answer within two working days." });

/* The live Contact page's own content (three inboxes, the form, the address and the phone), set in the About page's language.
   Added to it: what to put in a message so it is answered in one reply, and the places TechPlay is on (admin, Settings). */
const DESKS: { label: string; name: string; text: string; box: keyof Site["mail"]; to: string }[] = [
  { label: "Editorial", name: "The editors", text: "News tips, review requests, press releases, corrections and anything that fits nowhere else.", box: "editorial", to: "Write to the editors" },
  { label: "Partnerships", name: "Advertising", text: "Campaigns, sponsorships and giveaways. Kept separate from the newsroom.", box: "marketing", to: "Write to marketing" },
  { label: "Support", name: "Technical support", text: "Account problems, a library that will not sync, anything that is broken.", box: "support", to: "Write to support" },
];
const INCLUDE: { name: string; text: string }[] = [
  { name: "A news tip", text: "The link or the source, and what makes it news. Tips go to the editors." },
  { name: "A review request", text: "The game, its platforms, the release date and who to reach about a key." },
  { name: "A correction", text: "The article\u2019s address and what is wrong in it. If you are right, we fix it and say so." },
  { name: "Something broken", text: "The page, what you did and what happened. A screenshot helps." },
];
export default async function Page() {
  const [site, { figures }] = await Promise.all([getSite(), getStaff()]), s = site.raw;
  const nets = NETS.filter(([k]) => s[k]);
  return (
    <Shell wide>
      <Ld of={{ "@context": "https://schema.org", "@type": "ContactPage", name: "Contact TechPlay", url: `${ORIGIN}/contact`, about: { "@id": `${ORIGIN}/#organization` } }} />
      <main id="main" className="co abt cpg">
        <Hero eye="Contact" title="Contact us" lede="Three inboxes, so your message reaches the person who can answer it." art={{ src: "/about/p-contact.webp", alt: "Three TechPlay cards, one for each desk, an envelope with a red seal and a pen on a dark desk", w: 2400, h: 900 }} />
        <Nav items={[["The three desks", "#desks"], ["Send a message", "#message"], ["What to include", "#include"], ["Advertising", "#contact"]]} />

        {/* ---- the three inboxes ---- */}
        <section className="wrap cpg__sec" id="desks">
          <Head title="Pick the right desk" lede="A person reads every message. Pick the inbox that fits and you will normally hear back within two working days." />
          <ul className="cpg__tiles" style={{ "--n": 3 } as CSSProperties}>
            {DESKS.map((d, i) => (
              <li key={d.label} {...rv(i * 60)}>
                <div className="cpg__card">
                  <div className="cpg__card-top"><small className="cpg__k">{d.label}</small><h3>{d.name}</h3><p>{d.text}</p></div>
                  <div className="cpg__card-bar"><b>{site.mail[d.box]}</b><Btn to={[d.to, `mailto:${site.mail[d.box]}`]} /></div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ---- the form, and beside it the address, the help centre and the networks ---- */}
        <section className="abt__band" id="message">
          <div className="wrap cpg__sec cpg__talk">
            <div className="cpg__card" {...rv()}>
              <div className="cpg__card-top">
                <h2>Send us a message</h2>
                <p>Pick a subject and it goes to the right desk. We answer by email.</p>
                <ContactForm />
              </div>
            </div>
            <aside className="cpg__side" aria-label="Other ways to reach us">
              <div className="cpg__tile" {...rv(60)}>
                <h3>{site.phone ? "Phone and post" : "By post"}</h3>
                <address><b>{site.company}</b>{site.street}<br />{site.town}<br />{site.land}</address>
                <p>Our newsroom is in {site.newsroom}.</p>
                {site.phone && <a className="cpg__tel" href={site.tel}>{site.phone}<Go /></a>}
              </div>
              <div className="cpg__tile" {...rv(120)}>
                <h3>Something broken?</h3>
                <p>The help centre may already have the answer{figures?.answers ? `. It has ${nf(figures.answers)} of them, on accounts, libraries, orders and more` : ""}.</p>
                <Btn to={["Open the help centre", "/help"]} />
              </div>
              <div className="cpg__tile" {...rv(180)}>
                <h3>Find us elsewhere</h3>
                <p>Ask in the open, or follow what we publish.</p>
                <ul className="cpg__soc">
                  <li><a href={site.discord} target="_blank" rel="noopener noreferrer"><Glyph n="discord" />Discord</a></li>
                  {nets.map(([k, l, d]) => <li key={k}><a href={s[k]!} target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{d}</svg>{l}</a></li>)}
                </ul>
              </div>
            </aside>
          </div>
        </section>

        {/* ---- what to put in the message ---- */}
        <section className="wrap cpg__sec" id="include">
          <Head title="What to include" lede="With these details we can usually sort it out in one reply." />
          <ul className="cpg__tiles" style={{ "--n": 4 } as CSSProperties}>
            {INCLUDE.map((t, i) => <li key={t.name} {...rv(i * 50)}><div className="cpg__tile"><h3>{t.name}</h3><p>{t.text}</p></div></li>)}
          </ul>
        </section>

        <Touch eye="Partnerships" head="Planning a campaign?" text="See the formats we offer and what to send us for a quote.">
          <Pill to={["Advertising options", "/marketing"]} />
          <Btn to={[site.mail.marketing, `mailto:${site.mail.marketing}`]} />
        </Touch>
        <Motion />
      </main>
    </Shell>
  );
}
