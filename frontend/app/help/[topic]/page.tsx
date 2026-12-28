import { notFound } from "next/navigation";
import { Shell } from "../../studios/Shell";
import { Chip, Hero, Motion, Nav } from "../../_company/Kit";
import { getHelp } from "../data";
import { Answers, SearchBox, StillStuck } from "../Parts";
import { Ld } from "@/components/Ld";
import { ApiDown, HELP, ORIGIN } from "@/lib/api";
import { ROBOTS_INDEX, ROBOTS_NOINDEX } from "@/lib/seo";

const ABS = HELP.startsWith("http") ? HELP : ORIGIN + HELP;

type P = { params: Promise<{ topic: string }> };

/* One topic and everything filed under it. The list is the page: no paging, every answer a card. The other topics are the row
   under the head, the open one marked. */
export default async function Page({ params }: P) {
  const { topic } = await params, { topics, up } = await getHelp();
  const t = topics.find((x) => x.slug === topic);
  if (!up) throw new ApiDown("/help", null);
  if (!t) notFound();
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Ld of={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Help centre", ABS], [t.name, `${ABS}/${t.slug}`]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) }} />
        <Hero trail={[["Help centre", HELP], [t.short]]} title={t.name} lede={t.text} meta={[`${t.answers.length} ${t.answers.length === 1 ? "answer" : "answers"}`]} />
        <Nav items={topics.map((x) => [x.short, `${HELP}/${x.slug}`] as [string, string])} on={`${HELP}/${t.slug}`} label="Topics" />

        <section className="wrap cpg__sec" id="answers">
          {t.answers.length ? <Answers items={t.answers} /> : <div className="cpg__note"><Chip n="clock" /><p>Nothing published under this topic yet.</p></div>}
        </section>

        <section className="abt__band">
          <div className="wrap cpg__sec cpg__again">
            <h2>Not what you were after?</h2>
            <SearchBox />
          </div>
        </section>

        <StillStuck />
        <Motion />
      </main>
    </Shell>
  );
}

export async function generateMetadata({ params }: P) {
  const { topic } = await params, t = (await getHelp()).topics.find((x) => x.slug === topic);
  if (!t) return { title: "Not found", robots: ROBOTS_NOINDEX };
  const description = t.text || `Answers about ${t.name.toLowerCase()} on TechPlay.`, url = `${ABS}/${t.slug}`;
  return { title: t.name, description, robots: ROBOTS_INDEX, alternates: { canonical: url }, openGraph: { title: `${t.name} | TechPlay Help`, description, url, type: "website" } };
}
