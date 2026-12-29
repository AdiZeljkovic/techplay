import type { CSSProperties } from "react";
import { generatePageMetadata } from "@/lib/seo";
import docs from "../legal/docs.json";
import { Shell } from "../studios/Shell";
import { CHIEF, NEWSROOM, NO_ROLE, PUBLISHER } from "../_company/copy";
import { getWriters } from "../_company/people";
import { Btn, Chip, Face, Go, Head, Hero, LEGAL, Motion, Nav, Pill, Touch, nf, rv } from "../_company/Kit";

export const generateMetadata = () => generatePageMetadata("/impressum", { title: "Impressum", description: "Who publishes TechPlay, who writes it and how to reach us. Publisher, editors, contacts and legal documents." });

/* The Impressum, in the About page's language. The publisher's card, the two contact lines, the closing call and the copyright
   line are the live page's words (ImpressumClient.tsx). The masthead is the live staff list, grouped by the role the server gives
   each person, in the live page's order of roles. The three legal documents are linked as the live page's foot links them. */
const ROLES: [string, string][] = [[CHIEF, "Editors-in-Chief"], ["Managing Editor", "Managing Editor"], ["Editor", "Editors"], ["Journalist", "Journalists"], ["Moderator", "Community moderators"]];
const JOIN = "mailto:redakcija@techplay.gg?subject=" + encodeURIComponent("I would like to join TechPlay");
type Doc = { id: string; title: string; description: string; updated: string };

export default async function Page() {
  const { people } = await getWriters();
  const known = ROLES.map(([k]) => k);
  const groups: [string, typeof people][] = [
    ...ROLES.map(([k, label]) => [k === CHIEF && people.filter((p) => p.role === k).length === 1 ? CHIEF : label, people.filter((p) => p.role === k)] as [string, typeof people]),
    ...[...new Set(people.map((p) => p.role).filter((x): x is string => !!x && !known.includes(x)))].map((k) => [k, people.filter((p) => p.role === k)] as [string, typeof people]),
    [`${NO_ROLE}s`, people.filter((p) => !p.role)],
  ];
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="Legal" title="Impressum" lede="Who publishes TechPlay, who writes it, and how to reach us." />
        <Nav items={LEGAL} on="/impressum" label="Legal pages" />

        {/* ---- the publisher, and how to reach us ---- */}
        <section className="wrap cpg__sec" id="publisher">
          <Head eye="The company" title="Who publishes TechPlay" />
          <div className="cpg__pub">
            <div className="cpg__card" {...rv()}>
              <div className="cpg__card-top">
                <Chip n="globe" />
                <h3>{PUBLISHER.name}</h3>
                <address>{PUBLISHER.street}<br />{PUBLISHER.town}<br />{PUBLISHER.land}</address>
                <p>{PUBLISHER.name} publishes TechPlay and runs its business side: hosting, legal matters and partnerships. What we cover and how we score it is up to the editors.</p>
              </div>
              <div className="cpg__card-bar"><span>Newsroom in {NEWSROOM}</span><Btn to={["Who decides the score", "/rating-system#rules"]} /></div>
            </div>
            <div className="cpg__card" id="reach" {...rv(80)}>
              <div className="cpg__card-top">
                <span className="cpg__k">Contact us</span>
                <div className="cpg__rows">
                  <a href="mailto:redakcija@techplay.gg"><Chip n="mail" /><span><small>Email</small><b>redakcija@techplay.gg</b></span><Go /></a>
                  <a href="tel:+38762574783"><Chip n="phone" /><span><small>Phone</small><b>+387 62 574 783</b></span><Go /></a>
                </div>
              </div>
              <div className="cpg__card-bar"><span>Advertising and support have their own inboxes.</span><Btn to={["All contacts", "/contact"]} /></div>
            </div>
          </div>
        </section>

        {/* ---- the masthead, by role ---- */}
        <section className="abt__band" id="masthead">
          <div className="wrap cpg__sec">
            <Head eye="The people" title="The masthead" lede="Everyone who writes for TechPlay, by role.">
              <Btn to={["About the team", "/about#team"]} />
            </Head>
            {people.length === 0 ? <div className="cpg__note"><Chip n="clock" /><p>The list of writers did not load. Try again in a moment.</p></div> : (
              <div className={people.length <= 7 ? "cpg__mast" : undefined}>
                {groups.filter(([, list]) => list.length > 0).map(([label, list]) => (
                  <div className="cpg__mh" key={label} style={{ "--k": list.length } as CSSProperties}>
                    <span className="cpg__k">{label}</span>
                    <ul className="abt__crew">
                      {list.map((p) => {
                        const body = <><Face name={p.name} avatar={p.avatar} size={76} /><b>{p.name}</b><small>{nf(p.pieces)} {p.pieces === 1 ? "article" : "articles"}</small>{p.page && <Go />}</>;
                        return <li key={p.slug}>{p.page ? <a className="abt__mate" href={`/author/${p.slug}`}>{body}</a> : <div className="abt__mate">{body}</div>}</li>;
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ---- the legal documents ---- */}
        <section className="wrap cpg__sec" id="documents">
          <Head eye="Legal" title="Legal documents" />
          <ul className="cpg__tiles">
            {(docs as Doc[]).map((d, i) => (
              <li key={d.id} {...rv(i * 50)}>
                <a className="cpg__tile" href={`/${d.id}`}><Chip n={d.id === "privacy" ? "lock" : "doc"} /><Go /><h3>{d.title}</h3><p>{d.description}</p><p className="cpg__fine">Last updated {d.updated}</p></a>
              </li>
            ))}
          </ul>
        </section>

        <Touch eye="Join us" head="Want to join the team?" text="We look for writers, video editors and developers who love games and check their facts. Tell us what you would like to do and send something you have made." note={`© 2021 - ${new Date().getUTCFullYear()} TechPlay.gg. All rights reserved.`}>
          <Pill to={["Get in touch", JOIN]} />
        </Touch>
        <Motion />
      </main>
    </Shell>
  );
}
