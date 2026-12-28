import type { CSSProperties } from "react";
import { need } from "@/lib/api";
import { clean } from "@/lib/format";
import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { Btn, Checks, Chip, Head, Hero, Ico, Motion, Nav, Pill, Touch, rv } from "../_company/Kit";

export const generateMetadata = () => generatePageMetadata("/support", { title: "Support TechPlay", description: "Help keep TechPlay independent. Support us and get exclusive perks." });
export const revalidate = 600;

/* Support, as a calm company page (it was a game menu before; reading pages carry no game UI). The tiers, their prices, colours
   and perks are the live ones (SupportController@index), cheapest first. The words around them are the live page's
   (SupportClient.tsx), and the two ways to pay and the PayPal lines are the live checkout's. The table under the cards is worked
   out from the tiers' own lists: a line that reads "Everything in … tier" means the tier before it, so every perk gets a row. */
type Tier = { id: number; name: string; price: string; color: string; features: string[]; monthly: boolean };
const BENEFITS: [string, string, string][] = [
  ["shield", "Ad-free experience", "Browse TechPlay without interruptions. No banners, no pop-ups, just pure content."],
  ["badge", "Exclusive badges", "Stand out in comments and forums with a unique profile badge showcasing your rank."],
  ["bolt", "Direct impact", "Your contribution directly funds hardware for reviews, server costs, and freelance writers."],
];
const PAY: [string, string, string][] = [
  ["loop", "Monthly Subscription", "Best for long-term support. Auto-renews."],
  ["cal", "One-Time Pass", "Support for a single month. It does not renew by itself."],
  ["lock", "Paid through PayPal", "Securely processed by PayPal. Your payment information is encrypted and secure."],
];
const INHERIT = /^everything in .+ tier$/i;
const money = (p: string) => Number(p).toFixed(2);
const Tick = () => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-6.5" /></svg>;

export default async function Page() {
  /* The page still explains itself when the tiers cannot be read, and says so in their place */
  const r = await need<any[]>("/support/tiers", 600).catch(() => null);
  const tiers: Tier[] = (Array.isArray(r) ? r : []).filter((x) => x.is_active !== false).map((x) => ({ id: Number(x.id), name: clean(x.name), price: String(x.price), color: String(x.color ?? "#fff"), features: ((x.features ?? []) as string[]).map((f) => clean(f)), monthly: !!x.paypal_plan_id })).sort((a, b) => Number(a.price) - Number(b.price));
  /* every perk once, in the order the tiers introduce them, and the tiers that carry it */
  const own = tiers.map((t) => t.features.filter((f) => !INHERIT.test(f)));
  const has = tiers.map((t, i) => { const set = new Set<string>(); for (let k = i; k >= 0; k--) { own[k].forEach((f) => set.add(f)); if (!tiers[k].features.some((f) => INHERIT.test(f))) break; } return set; });
  const perks = [...new Set(own.flat())];
  /* A tier renews only when it has a plan at PayPal; without one a month is paid once */
  const monthly = tiers.some((t) => t.monthly), pay = PAY.filter(([icon]) => monthly || icon !== "loop");
  return (
    <Shell wide>
      <main id="main" className="co abt cpg">
        <Hero eye="Support" title="Support TechPlay" lede="Join our inner circle. Get exclusive benefits while supporting independent gaming journalism." art={{ src: "/about/p-support.webp", alt: "A TechPlay supporter card and three brass-rimmed tier badges in blue, violet and amber", w: 2400, h: 900 }} />
        <Nav items={[["Why support us", "#why"], ["The tiers", "#tiers"], ...(perks.length && tiers.length > 1 ? [["Compare", "#compare"] as [string, string]] : []), ["How payment works", "#pay"], ["Questions", "#contact"]]} />

        {/* ---- why: the live page's words and its three benefits ---- */}
        <section className="wrap cpg__sec" id="why">
          <Head eye="Why support us" title="Level up your experience" lede="TechPlay is built by gamers, for gamers. Your support helps us remain independent, ad-free for members, and focused on high-quality content without clickbait." />
          <ul className="cpg__tiles">
            {BENEFITS.map(([icon, name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><Chip n={icon} /><h3>{name}</h3><p>{text}</p></div></li>)}
          </ul>
        </section>

        {/* ---- the tiers, each in the colour the server gives it ---- */}
        <section className="abt__band" id="tiers">
          <div className="wrap cpg__sec">
            <Head eye="The tiers" title="Choose your tier" lede={monthly ? "Every tier is billed for one month at a time. You can subscribe, or pay for a single month." : "You pay for one month at a time. Nothing renews by itself."} />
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
                        <p className="cpg__price"><b>{money(t.price)}€</b><span>a month</span></p>
                        <Checks items={t.features} />
                      </div>
                      <div className="cpg__tier-bar">
                        <a className="pill" href={`/support/checkout?tier=${t.id}`}>Join now<span className="disc" aria-hidden="true" /></a>
                        <span>{t.monthly ? "Monthly or one-time" : "One month, paid once"}</span>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* ---- what each tier includes, line by line ---- */}
        {perks.length > 0 && tiers.length > 1 && (
          <section className="wrap cpg__sec" id="compare">
            <Head eye="Compare" title="What each tier includes" />
            <div className="cpg__scroll" {...rv(60)}>
              <table className="cpg__table">
                <thead>
                  <tr><th scope="col">Perk</th>{tiers.map((t) => <th scope="col" key={t.id}><i style={{ "--c": t.color } as CSSProperties} aria-hidden="true" />{t.name}<small>{money(t.price)}€<span> a month</span></small></th>)}</tr>
                </thead>
                <tbody>
                  {perks.map((p) => (
                    <tr key={p}>
                      <th scope="row">{p}</th>
                      {tiers.map((t, i) => <td key={t.id} style={{ "--c": t.color } as CSSProperties}>{has[i].has(p) ? <><Tick /><b className="sr">Included</b></> : <><span aria-hidden="true">—</span><b className="sr">Not included</b></>}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ---- how payment works: the live checkout's own words ---- */}
        <section className="abt__band" id="pay">
          <div className="wrap cpg__sec">
            <Head eye="Payment" title="How payment works" lede="You need a TechPlay account to become a supporter, so joining starts with signing in." />
            <ul className="cpg__tiles">
              {pay.map(([icon, name, text], i) => <li key={name} {...rv(i * 50)}><div className="cpg__tile"><Chip n={icon} /><h3>{name}</h3><p>{text}</p></div></li>)}
            </ul>
          </div>
        </section>

        <Touch eye="Independent" head="Help keep TechPlay independent" text="Support us and get exclusive perks.">
          {tiers.length > 0 && <Pill to={["See the tiers", "#tiers"]} />}
          <Btn to={["Ask a question", "/contact"]} />
        </Touch>
        <Motion />
      </main>
    </Shell>
  );
}
