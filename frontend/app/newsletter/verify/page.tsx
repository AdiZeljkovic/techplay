import { Shell } from "../../studios/Shell";
import { Btn, Hero, Pill } from "../../_company/Kit";

export const metadata = { title: "Newsletter: TechPlay", robots: { index: false, follow: false } };

/* Where the confirmation link lands. The live page confirms the token with the server; this preview sends nothing, and says so. */
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <Shell wide>
      <main id="main" className="co abt cpg cpg--rc">
        {token ? (
          <Hero eye="Newsletter" title="Verifying your subscription" lede="On the live site this link confirms the address it was sent to, then takes you to the front page." meta={["Preview: nothing was confirmed from here."]}>
            <div className="abt__acts"><Pill to={["Back to TechPlay", "/"]} /><Btn to={["Help centre", "/help"]} /></div>
          </Hero>
        ) : (
          <Hero eye="Newsletter" title="Verification Failed" lede="Validation token missing.">
            <div className="abt__acts"><Pill to={["Back to Home", "/"]} /><Btn to={["Help centre", "/help"]} /></div>
          </Hero>
        )}
      </main>
    </Shell>
  );
}
