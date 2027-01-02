import type { CSSProperties } from "react";
import docs from "./docs.json";
import { Choice } from "./Choice";
import { getSite, legal } from "@/lib/site";
import { Btn, Hero, LEGAL, Motion, Nav, Pill, Touch, rv } from "../_company/Kit";

type D = { id: string; title: string; description: string; updated: string; points: string[]; sections: { n: string | null; title: string; html: string; choice?: boolean }[] };
const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const words = (d: D) => d.sections.reduce((n, s) => n + s.html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length, 0);

/* A legal page in the company pages' language: the title and the three facts about the text in the head, the legal family as the
   row under it, up to four things worth knowing as tiles, then the text with its list of sections beside it. The words live in
   docs.json and describe what the code does (see docs/README.md, Pravne stranice): change them when the code changes. The company, its address and the inboxes in
   them follow the admin's Settings (lib/site.ts). A section
   marked `choice` carries the button that opens Google's consent message again. */
export async function LegalDoc({ id }: { id: "privacy" | "terms" | "cookies" }) {
  const site = await getSite(), doc = (docs as D[]).find((x) => x.id === id)!;
  const d = { ...doc, sections: doc.sections.map((s) => ({ ...s, html: legal(s.html, site) })) };
  const mail = [...d.sections].reverse().map((s) => s.html.match(/mailto:([^"?]+)/)?.[1]).find(Boolean) ?? site.mail.editorial;
  return (
    <main id="main" className="co abt cpg">
      <Hero eye="Legal" title={d.title} lede={d.description} meta={[`Last updated ${d.updated}`, `${d.sections.length} sections`, `${Math.max(1, Math.round(words(d) / 230))} min read`]} />
      <Nav items={LEGAL} on={`/${id}`} label="Legal pages" />

      {d.points.length > 0 && (
        <section className="wrap cpg__sec" style={{ paddingBottom: 0 }} aria-label="At a glance">
          <ul className="cpg__tiles" style={{ "--n": Math.min(d.points.length, 4) } as CSSProperties}>
            {d.points.map((p, i) => <li key={p} {...rv(i * 50)}><div className="cpg__tile"><h3>{p}</h3></div></li>)}
          </ul>
        </section>
      )}

      <div className="wrap cpg__doc">
        <nav className="cpg__toc" aria-label="Sections">
          <span className="cpg__k">Sections</span>
          <ol>{d.sections.map((s, i) => <li key={s.title}><a href={`#${slug(s.title)}`}><span>{String(s.n ?? i + 1).padStart(2, "0")}</span>{s.title}</a></li>)}</ol>
        </nav>
        <div className="cpg__arts">
          {d.sections.map((s, i) => (
            <section key={s.title} id={slug(s.title)}>
              <span className="cpg__no" aria-hidden="true">{String(s.n ?? i + 1).padStart(2, "0")}</span>
              <div><h2>{s.title}</h2><div className="cpg__prose" dangerouslySetInnerHTML={{ __html: s.html }} />{s.choice && <Choice />}</div>
            </section>
          ))}
        </div>
      </div>

      <Touch eye="Questions" head="Questions about this page?" text="Write to us and a person will answer.">
        <Pill to={[mail, `mailto:${mail}`]} />
        <Btn to={["Contact page", "/contact"]} />
      </Touch>
      <Motion />
    </main>
  );
}
