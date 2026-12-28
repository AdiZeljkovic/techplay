import { Shell } from "../studios/Shell";
import { Btn, Chip, Go, Head, Hero, Motion, rv } from "../_company/Kit";
import { getHelp } from "./data";
import { href, mark, SearchBox, StillStuck } from "./Parts";

export const metadata = { title: "Help centre: TechPlay" };

/* The front of the help centre, as the live one is shaped (a search with a directory underneath), in the company pages'
   language. Every topic is a card: what it covers, its first answers, and the way to the rest on the bar in its foot. */
export default async function Page() {
  const { topics, popular } = await getHelp();
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="Help centre" title="How can we help?" lede="Written answers to the things that go wrong most. If none of them fits, the bottom of every page reaches a person.">
          <SearchBox big />
          {popular.length > 0 && <p className="cpg__pop"><span>Read most</span>{popular.slice(0, 4).map((p) => <a key={p.slug} href={href(p)}>{p.title}</a>)}</p>}
        </Hero>

        <section className="wrap cpg__sec" id="topics">
          <Head eye="The directory" title="Browse by topic" />
          {topics.length === 0 ? <div className="cpg__note"><Chip n="clock" /><p>The help centre did not load. Try again in a moment.</p></div> : (
            <ul className="cpg__topics">
              {topics.map((t, i) => (
                <li key={t.slug} {...rv((i % 3) * 50)}>
                  <article className="cpg__card">
                    <div className="cpg__card-top">
                      <Chip n={mark(t.slug)} />
                      <h3><a href={`/help/${t.slug}`}>{t.name}</a></h3>
                      {t.text && <p>{t.text}</p>}
                      <ul className="cpg__links">{t.answers.slice(0, 4).map((a) => <li key={a.slug}><a href={href(a)}>{a.title}<Go /></a></li>)}</ul>
                    </div>
                    <div className="cpg__card-bar"><span>{t.answers.length} {t.answers.length === 1 ? "answer" : "answers"}</span><Btn to={[t.answers.length > 4 ? `All ${t.answers.length} answers` : "Open topic", `/help/${t.slug}`]} /></div>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </section>

        <StillStuck title="Didn’t find what you need?" text="Tell us what you were looking for. Every question asked is one of the pages that ends up here — so asking is not an imposition, it is how this section gets written." />
        <Motion />
      </main>
    </Shell>
  );
}
