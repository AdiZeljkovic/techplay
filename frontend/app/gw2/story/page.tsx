import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Story } from "../Story";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "Guild Wars 2 Story Progress",
  description: "Which story chapters we can detect on each of your Guild Wars 2 characters, per character, because that is how the game records it.",
  keywords: ["gw2 story progress", "guild wars 2 personal story tracker", "gw2 living world progress"],
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/story" },
};

export default function Page() {
  return <Shell wide><AccountHost><Story /></AccountHost></Shell>;
}
