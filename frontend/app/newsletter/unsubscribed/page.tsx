import { Shell } from "../../studios/Shell";
import { Btn, Hero, Pill } from "../../_company/Kit";

export const metadata = { title: "Unsubscribed: TechPlay", robots: { index: false, follow: false } };

/* Where the unsubscribe link lands: a receipt, not a form. The live API has already acted on the click. */
export default function Page() {
  return (
    <Shell wide>
      <main id="main" className="co abt cpg cpg--rc">
        <Hero eye="Newsletter" title="You’re off the list" lede="We won’t send you the newsletter again. Nothing else changes — if you have an account, it stays exactly as it was." meta={[<>Left by mistake? <a href="https://techplay.gg/#newsletter">Sign up again</a> — we’ll send one mail to confirm it’s you.</>]}>
          <div className="abt__acts"><Pill to={["Back to TechPlay", "/"]} /><Btn to={["Help centre", "/help"]} /></div>
        </Hero>
      </main>
    </Shell>
  );
}
