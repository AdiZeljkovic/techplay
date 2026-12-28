import { notFound, permanentRedirect } from "next/navigation";
import { Shell } from "../../../studios/Shell";
import { Go, Hero, Motion } from "../../../_company/Kit";
import { getAnswer, getHelp } from "../../data";
import { href, StillStuck } from "../../Parts";
import { Vote } from "../../Vote";
import { Ld } from "@/components/Ld";
import { HELP, ORIGIN } from "@/lib/api";
import { ROBOTS_INDEX, ROBOTS_NOINDEX } from "@/lib/seo";

const ABS = HELP.startsWith("http") ? HELP : ORIGIN + HELP;

type P = { params: Promise<{ topic: string; slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

/* One answer, set as a document: the other answers of its topic stay beside it, the open one marked. Its slug is unique across
   the centre, so a wrong topic in the address goes to the right one, as on the live site. */
export default async function Page({ params, searchParams }: P) {
  const { topic, slug } = await params, [a, { topics }] = await Promise.all([getAnswer(slug), getHelp()]);
  if (!a) notFound();
  if (a.topic && a.topic !== topic) {
    const s = new URLSearchParams(Object.entries(await searchParams).filter((e): e is [string, string] => typeof e[1] === "string"));
    permanentRedirect(`${HELP}/${a.topic}/${slug}${s.size ? `?${s}` : ""}`);
  }
  const t = topics.find((x) => x.slug === a.topic), also = a.related.filter((r) => r.topic !== a.topic);
  const more = t && t.answers.length > 1 ? t : null;
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Ld of={[
          { "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.seo.description, datePublished: a.seo.published, dateModified: a.seo.updated, mainEntityOfPage: { "@type": "WebPage", "@id": `${ABS}/${a.topic}/${a.slug}` }, publisher: { "@type": "Organization", "@id": `${ORIGIN}/#organization`, name: "TechPlay", url: ORIGIN } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Help centre", ABS], ...(t ? [[t.name, `${ABS}/${t.slug}`]] : []), [a.title, `${ABS}/${a.topic}/${a.slug}`]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
        ]} />
        <Hero trail={[["Help centre", HELP], [t?.short ?? "Topic", t ? `${HELP}/${t.slug}` : undefined]]} title={a.title} lede={a.excerpt} meta={[a.reviewed && `Last reviewed ${a.reviewed}`]} />

        <div className="wrap cpg__doc cpg__doc--ans" style={more ? undefined : { gridTemplateColumns: "minmax(0, 1fr)" }}>
          {more && (
            <nav className="cpg__toc" aria-label={`More in ${more.name}`}>
              <span className="cpg__k">More in {more.short}</span>
              <ul>{more.answers.map((x) => <li key={x.slug}><a href={href(x)} aria-current={x.slug === a.slug ? "page" : undefined}>{x.title}</a></li>)}</ul>
            </nav>
          )}
          <div>
            <div className="cpg__prose" dangerouslySetInnerHTML={{ __html: a.html }} />
            <Vote slug={a.slug} />
            {also.length > 0 && <section className="cpg__rel"><h2>Related</h2><ul className="cpg__links">{also.map((r) => <li key={r.slug}><a href={href(r)}>{r.title}<Go /></a></li>)}</ul></section>}
          </div>
        </div>

        <StillStuck slug={a.slug} />
        <Motion />
      </main>
    </Shell>
  );
}

export async function generateMetadata({ params }: P) {
  const a = await getAnswer((await params).slug);
  if (!a) return { title: "Not found", robots: ROBOTS_NOINDEX };
  /* always the topic the answer belongs to, whatever the address said */
  const { title, description, hidden } = a.seo, url = `${ABS}/${a.topic}/${a.slug}`;
  return { title, description, robots: hidden ? ROBOTS_NOINDEX : ROBOTS_INDEX, alternates: { canonical: url }, openGraph: { title, description, url, type: "article" } };
}
