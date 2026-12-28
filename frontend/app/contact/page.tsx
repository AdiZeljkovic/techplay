import type { CSSProperties } from "react";
import { Glyph } from "@/components/Glyph";
import { api } from "@/lib/api";
import { Shell } from "../studios/Shell";
import { NETS } from "../premiere/Foot";
import { getStaff } from "../legal/data";
import { Btn, Chip, Go, Head, Hero, Motion, Nav, Pill, Touch, nf, rv } from "../_company/Kit";
import { generatePageMetadata } from "@/lib/seo";
import { ContactForm } from "./Form";

export const generateMetadata = () => generatePageMetadata("/contact", { title: "Contact Us", description: "Have a news tip, partnership inquiry, or need technical support? Contact TechPlay via email or our contact form. Reach our editorial, marketing, or support teams directly." });

/* The live Contact page's own content (three inboxes, the form, the address and the phone), set in the About page's language.
   Added to it: what to put in a message so it is answered in one reply, and the places TechPlay is on (GET /settings). */
const DESKS: { icon: string; label: string; name: string; text: string; mail: string; to: string }[] = [
  { icon: "paper", label: "Editorial", name: "General & Editorial", text: "News tips, review requests, press releases, corrections.", mail: "redakcija@techplay.gg", to: "Write to the editors" },
  { icon: "horn", label: "Partnerships", name: "Advertising & Partnerships", text: "Advertising, sponsorships and partnerships. Handled separately from editorial.", mail: "marketing@techplay.gg", to: "Write to marketing" },
  { icon: "life", label: "Support", name: "Technical Support", text: "Account problems, a Steam import that will not sync, anything broken.", mail: "support@techplay.gg", to: "Write to support" },
];
const INCLUDE: { icon: string; name: string; text: string }[] = [
  { icon: "bolt", name: "A news tip", text: "The link or the source, and what makes it news. Tips go to the editors." },
  { icon: "star", name: "A review request", text: "The game, its platforms, the release date and who to reach about a key." },
  { icon: "edit", name: "A correction", text: "The article\u2019s address and what is wrong in it. The editors read every one." },
  { icon: "bug", name: "Something broken", text: "The page, what you did and what happened. A screenshot saves a round trip." },
];
const DISCORD = "https://discord.gg/wPQG9gUMXH";
export default async function Page() {
  const [r, { figures }] = await Promise.all([api<any>("/settings", 3600), getStaff()]), s = r?.data ?? r ?? {};
  const nets = NETS.filter(([k]) => s[k]);
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="Contact" title="Contact us" lede="Three inboxes, so your message reaches the person who can answer it." art={{ src: "/about/p-contact.webp", alt: "Three TechPlay cards, one for each desk, an envelope with a red seal and a pen on a dark desk", w: 2400, h: 900 }} />
        <Nav items={[["The three desks", "#desks"], ["Send a message", "#message"], ["What to include", "#include"], ["Advertising", "#contact"]]} />

        {/* ---- the three inboxes ---- */}
        <section className="wrap cpg__sec" id="desks">
          <Head title="Pick the right desk" lede="Every message is read by a person. Pick the inbox that fits and you will normally hear back within two working days — sooner if something on the site is broken." />
          <ul className="cpg__tiles" style={{ "--n": 3 } as CSSProperties}>
            {DESKS.map((d, i) => (
              <li key={d.mail} {...rv(i * 60)}>
                <div className="cpg__card">
                  <div className="cpg__card-top"><Chip n={d.icon} /><small className="cpg__k">{d.label}</small><h3>{d.name.split(" & ").flatMap((x, k) => (k ? [<span className="abt__amp" key={k}> &amp; </span>, x] : [x]))}</h3><p>{d.text}</p></div>
                  <div className="cpg__card-bar"><b>{d.mail}</b><Btn to={[d.to, `mailto:${d.mail}`]} /></div>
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
                <p>We try to respond within 24–48 hours. Weekends might take a bit longer (we&apos;re human).</p>
                <ContactForm />
              </div>
            </div>
            <aside className="cpg__side" aria-label="Other ways to reach us">
              <div className="cpg__tile" {...rv(60)}>
                <Chip n="pin" />
                <h3>Visit us / mail us</h3>
                <address><b>Luminor Solutions</b>71000 Sarajevo<br />Bosnia and Herzegovina</address>
                <a className="cpg__tel" href="tel:+38762574783">+387 62 574 783<Go /></a>
              </div>
              <div className="cpg__tile" {...rv(120)}>
                <Chip n="life" />
                <h3>Something broken?</h3>
                <p>The help centre may already have the answer{figures?.answers ? `: ${nf(figures.answers)} written answers to the things that go wrong most` : ""}.</p>
                <Btn to={["Open the help centre", "/help"]} />
              </div>
              <div className="cpg__tile" {...rv(180)}>
                <Chip n="chat" />
                <h3>Find us elsewhere</h3>
                <p>Ask in the open, or follow what we publish.</p>
                <ul className="cpg__soc">
                  <li><a href={s.discord_url || DISCORD} target="_blank" rel="noopener noreferrer"><Glyph n="discord" />Discord</a></li>
                  {nets.map(([k, l, d]) => <li key={k}><a href={s[k]} target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{d}</svg>{l}</a></li>)}
                </ul>
              </div>
            </aside>
          </div>
        </section>

        {/* ---- what to put in the message ---- */}
        <section className="wrap cpg__sec" id="include">
          <Head title="What to include" lede="The details that let us answer in one reply." />
          <ul className="cpg__tiles" style={{ "--n": 4 } as CSSProperties}>
            {INCLUDE.map((t, i) => <li key={t.name} {...rv(i * 50)}><div className="cpg__tile"><Chip n={t.icon} /><h3>{t.name}</h3><p>{t.text}</p></div></li>)}
          </ul>
        </section>

        <Touch eye="Partnerships" head="Planning a campaign?" text="Advertising, sponsorships and giveaways go through our commercial team, separately from the newsroom.">
          <Pill to={["Advertising options", "/marketing"]} />
          <Btn to={["marketing@techplay.gg", "mailto:marketing@techplay.gg"]} />
        </Touch>
        <Motion />
      </main>
    </Shell>
  );
}
