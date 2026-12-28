import "./gw2.css";
import type { Metadata } from "next";
import { Shell } from "../studios/Shell";
import { AccountHost } from "./Account";
import { Tonight } from "./Tonight";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "Guild Wars 2 Progression Advisor — What Should I Do Next?",
  description: "Connect your Guild Wars 2 account and get specific next steps: unspent mastery points, ascended gear gaps, Agony Resistance for Tier 4 fractals, achievements you are one step from finishing, and what is still open in your Wizard's Vault.",
  keywords: ["guild wars 2 progression", "gw2 what should i do next", "gw2 account tracker", "gw2 mastery points tracker", "gw2 ascended gear checklist", "gw2 agony resistance calculator", "gw2 wizards vault tracker", "gw2 achievement tracker", "guild wars 2 api key tool"],
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2" },
};

export default function Page() {
  return <Shell><AccountHost><Tonight /></AccountHost></Shell>;
}
