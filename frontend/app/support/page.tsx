import type { CSSProperties } from "react";
import { HELP, need } from "@/lib/api";
import { clean } from "@/lib/format";
import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { Btn, Checks, Chip, Head, Hero, Ico, Motion, Nav, Pill, Touch, rv } from "../_company/Kit";

export const generateMetadata = () => generatePageMetadata("/support", { title: "Support TechPlay", description: "No game publisher stands behind TechPlay. See what reader support pays for, what each tier includes and how payment works." });
export const revalidate = 600;

/* Support, as a calm company page (it was a game menu before; reading pages carry no game UI). The tiers, their prices, colours
   and perks are the admin's (SupportController@index), cheapest first. The three things support pays for are the live page's own. */
type Tier = { id: number; name: string; price: string; color: string; features: string[]; monthly: boolean };
const PAYS: [string, string, string][] = [
  ["cpu", "Hardware for reviews", "The equipment we test games and gear on."],
  ["globe", "Servers", "Hosting for the site, the games database and your library."],
  ["edit", "Writers", "Fees for freelance writers."],
];
const PAY: [string, string, string][] = [
  ["loop", "Every month", "The payment renews until you cancel it in PayPal."],
  ["cal", "One month", "You pay once and nothing renews by itself."],
  ["lock", "Through PayPal", "You pay on PayPal’s side. We never see your card or bank details."],
];
const money = (p: string) => Number(p).toFixed(2);

export default async function Page() {
  /* The page still explains itself when the tiers cannot be read, and says so in their place */
  const r = await need<any[]>("/support/tiers", 600).catch(() => null);
  const tiers: Tier[] = (Array.isArray(r) ? r : []).filter((x) => x.is_active !== false).map((x) => ({ id: Number(x.id), name: clean(x.name), price: String(x.price), color: String(x.color ?? "#fff"), features: ((x.features ?? []) as string[]).map((f) => clean(f)), monthly: !!x.paypal_plan_id })).sort((a, b) => Number(a.price) - Number(b.price));
  /* A tier renews only when it has a plan at PayPal; without one a month is paid once */
  const monthly = tiers.some((t) => t.monthly), pay = PAY.filter(([icon]) => monthly || icon !== "loop");
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="Support" title="Support TechPlay" lede="No game publisher stands behind TechPlay. Readers who chip in help keep it that way." art={{ src: "/about/p-support.webp", alt: "A TechPlay supporter card and three brass-rimmed tier badges in blue, violet and amber", w: 2400, h: 900 }} />
        <Nav items={[["What it pays for", "#why"], ["The tiers", "#tiers"], ["How payment works", "#pay"], ["Questions", "#contact"]]} />

        {/* ---- what the money is for, and what it does not buy ---- */}
        <section className="wrap cpg__sec" id="why">
          <Head eye="Why support us" title="What your support pays for" lede="TechPlay is free to read. Advertising and readers pay for the work behind it." />
          <ul className="cpg__tiles">
            {PAYS.map(([icon, name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><Chip n={icon} /><h3>{name}</h3><p>{text}</p></div></li>)}
          </ul>
          <div className="cpg__note cpg__note--under" {...rv(120)}><Chip n="shield" /><p><strong>What it does not buy:</strong> a better score, a kinder review or a say in our conclusions.</p></div>
        </section>

        {/* ---- the tiers, each in the colour the server gives it ---- */}
        <section className="abt__band" id="tiers">
          <div className="wrap cpg__sec">
            <Head eye="The tiers" title="Choose your tier" lede={monthly ? "Each tier is paid by the month. Let it renew, or pay for a single month." : "Each tier lasts one month. You pay once and nothing renews by itself."} />
            {tiers.length === 0 ? (
              <div className="cpg__note"><Chip n="clock" /><p>Support tiers are unavailable right now. Please try again shortly.</p></div>
            ) : (
              <ul className="cpg__tiers" style={{ "--n": Math.min(tiers.length, 3) } as CSSProperties}>
                {tiers.map((t, i) => (
                  <li key={t.id} {...rv(i * 60)}>
                    <article className="cpg__tier" style={{ "--c": t.color } as CSSProperties}>
                      <div className="cpg__tier-top">
                        <span className="cpg__medal" aria-hidden="true"><Ico n="badge" /></span>
                        <h3>{t.name}</h3>
                        <p className="cpg__price"><b>€{money(t.price)}</b><span>a month</span></p>
                        <Checks items={t.features} />
                      </div>
                      <div className="cpg__tier-bar">
                        <a className="pill" href={`/support/checkout?tier=${t.id}`}>Join now<span className="disc" aria-hidden="true" /></a>
                        <span>{t.monthly ? "Monthly or once" : "One month, paid once"}</span>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* ---- how payment works ---- */}
        <section className="wrap cpg__sec" id="pay">
          <Head eye="Payment" title="How payment works" lede="Your tier belongs to your TechPlay account, so you sign in before you pay." />
          <ul className="cpg__tiles" style={{ "--n": pay.length } as CSSProperties}>
            {pay.map(([icon, name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><Chip n={icon} /><h3>{name}</h3><p>{text}</p></div></li>)}
          </ul>
        </section>

        <Touch eye="Questions" head="Something to ask first?" text="Write to us before you pay and we will answer it.">
          <Pill to={["Ask a question", "/contact"]} />
          <Btn to={["Answers about support", `${HELP}/shop-and-supporting-us`]} />
        </Touch>
        <Motion />
      </main>
    </Shell>
  );
}
