import "./gw2.css";
import type { Metadata } from "next";
import { Ld, trail } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { ROBOTS_INDEX, shareImage } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { AccountHost } from "./Account";
import { Tonight } from "./Tonight";

/* The tool's front door: a visitor reads what it does before anything is asked of them, so this page may be found.
   The pages behind it are somebody's own account and stay out. */
const meta: Metadata = {
  title: "GW2 Advisor: What to Do Next in Guild Wars 2",
  description: "Connect your Guild Wars 2 account and get specific next steps: unspent mastery points, ascended gear gaps, Agony Resistance for Tier 4 fractals, achievements you are one step from finishing, and what is still open in your Wizard's Vault.",
  keywords: ["guild wars 2 progression", "gw2 what should i do next", "gw2 account tracker", "gw2 mastery points tracker", "gw2 ascended gear checklist", "gw2 agony resistance calculator", "gw2 wizards vault tracker", "gw2 achievement tracker", "guild wars 2 api key tool"],
  alternates: { canonical: "/gw2" },
};

export async function generateMetadata(): Promise<Metadata> {
  const images = await shareImage(), title = String(meta.title), description = String(meta.description);
  return { ...meta, robots: ROBOTS_INDEX, openGraph: { title, description, url: `${ORIGIN}/gw2`, type: "website", siteName: "TechPlay", images }, twitter: { card: "summary_large_image", title, description, images: images.map((x) => x.url) } };
}

const APP = { "@context": "https://schema.org", "@type": "WebApplication", name: "GW2 Advisor", url: `${ORIGIN}/gw2`, description: meta.description, applicationCategory: "GameApplication", operatingSystem: "Any", isAccessibleForFree: true, about: { "@type": "VideoGame", name: "Guild Wars 2" } };

export default function Page() {
  return <Shell><Ld of={[APP, trail(ORIGIN, ["GW2 Advisor", "/gw2"])]} /><AccountHost><Tonight /></AccountHost></Shell>;
}
