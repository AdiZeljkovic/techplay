import { redirect } from "next/navigation";
import { Shell } from "../../studios/Shell";
import { Btn, Hero, Motion, Pill } from "../../_company/Kit";
import { getHelp, searchHelp } from "../data";
import { Answers, CONTACT, SearchBox, StillStuck } from "../Parts";

export const metadata = { title: "Search: TechPlay Help", robots: { index: false, follow: true } };

/* Results, rendered on the server. As on the live site, a search without a search goes to the front page, which carries the same box. */
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[]; as?: string }> }) {
  const p = await searchParams, q = ((Array.isArray(p.q) ? p.q[0] : p.q) ?? "").trim().slice(0, 100);
  if (q.length < 2) redirect(p.as === "member" ? "/help?as=member" : "/help");
  const [res, { topics }] = await Promise.all([searchHelp(q), getHelp()]);
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero trail={[["Help centre", "/help"], ["Search"]]} title="Search" meta={[res ? `${res.length} ${res.length === 1 ? "answer" : "answers"} for “${q}”` : "Search is not answering right now. Try again in a moment."]}>
          <SearchBox q={q} />
        </Hero>

        {res && (
          <section className="wrap cpg__sec" id="results">
            {res.length > 0 ? <Answers items={res} q={q} topics={topics} /> : (
              <div className="cpg__empty">
                <h2>Nothing matched “{q}”</h2>
                <p>Try fewer words, or the name of what you were doing — “steam library”, “verification email”, “delete account”. If there is no answer written yet, asking us is how one gets written.</p>
                <div className="abt__acts"><Pill to={["Ask us", `${CONTACT}&q=${encodeURIComponent(q)}`]} /><Btn to={["Browse all topics", "/help"]} /></div>
              </div>
            )}
          </section>
        )}

        <StillStuck />
        <Motion />
      </main>
    </Shell>
  );
}
