import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Trophies } from "../Trophies";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "Guild Wars 2 Achievements — Your Points, Groups and Nearest Finishes",
  description: "Your achievement points added up, the game's groups and categories with how far along each is, what is closest to done, and what you finished lately.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/achievements" },
};

export default function Page() {
  return <Shell wide><AccountHost><Trophies /></AccountHost></Shell>;
}
