import { notFound } from "next/navigation";
import { Shell } from "../../studios/Shell";
import { Chip, Hero, Motion, Nav } from "../../_company/Kit";
import { getHelp } from "../data";
import { Answers, SearchBox, StillStuck } from "../Parts";

type P = { params: Promise<{ topic: string }> };

/* One topic and everything filed under it. The list is the page: no paging, every answer a card. The other topics are the row
   under the head, the open one marked. */
export default async function Page({ params }: P) {
  const { topic } = await params, { topics } = await getHelp();
  const t = topics.find((x) => x.slug === topic);
  if (!t) notFound();
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero trail={[["Help centre", "/help"], [t.short]]} title={t.name} lede={t.text} meta={[`${t.answers.length} ${t.answers.length === 1 ? "answer" : "answers"}`]} />
        <Nav items={topics.map((x) => [x.short, `/help/${x.slug}`] as [string, string])} on={`/help/${t.slug}`} label="Topics" />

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
  return { title: t ? `${t.name}: TechPlay Help` : "Not found" };
}
