import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Ledger } from "../Ledger";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "Your Guild Wars 2 account — ownership, armory, collections",
  description: "What your Guild Wars 2 account owns and what came with it, your legendary armory, collections and what is waiting at the trading post.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/account" },
};

export default function Page() {
  return <Shell wide><AccountHost><Ledger /></AccountHost></Shell>;
}
