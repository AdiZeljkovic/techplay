import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Next } from "../Next";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "What should I do next in Guild Wars 2? — Your recommendations",
  description: "Every recommendation for your own Guild Wars 2 account, re-weighed for the goal you pick, with how sure each one is and what stands in the way.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/next" },
};

export default function Page() {
  return <Shell wide><AccountHost><Next /></AccountHost></Shell>;
}
