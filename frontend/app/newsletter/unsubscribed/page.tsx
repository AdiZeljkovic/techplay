import { Shell } from "../../studios/Shell";
import { Btn, Hero, Pill } from "../../_company/Kit";
import { SignUp } from "../Forms";

export const metadata = { title: "Unsubscribed", robots: { index: false, follow: false } };

/* Where the unsubscribe link lands: the API has already acted on the click. Under the receipt, the way back for somebody who pressed it by mistake. */
export default function Page() {
  return (
    <Shell wide>
      <main id="main" className="co abt cpg cpg--rc">
        <Hero eye="Newsletter" title="You’re off the list" lede="We won’t send you the newsletter again. Nothing else changes — if you have an account, it stays exactly as it was." meta={["Left by mistake? Sign up again and we’ll send one mail to confirm it’s you."]}>
          <SignUp label="Sign up again" />
          <div className="abt__acts"><Pill to={["Back to TechPlay", "/"]} /><Btn to={["Help centre", "/help"]} /></div>
        </Hero>
      </main>
    </Shell>
  );
}
