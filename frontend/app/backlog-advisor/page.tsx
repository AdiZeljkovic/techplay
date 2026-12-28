import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../latest/feed.css";
import "./advisor.css";
import { ORIGIN } from "@/lib/api";
import { getMenus, PNAV } from "@/lib/premiere";
import { generatePageMetadata } from "@/lib/seo";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { crumbs, Ld } from "../games/Ld";
import { Deal } from "./Deal";

export const generateMetadata = () => generatePageMetadata("/backlog-advisor", { title: "Backlog Advisor", description: "Personalised game recommendations scored against your own collection — the genres you finish, the players who share your shelf, and how good the game actually is." });

const tool = {
  "@context": "https://schema.org", "@type": "WebApplication", name: "Backlog Advisor", applicationCategory: "GameApplication", operatingSystem: "Web Browser", url: `${ORIGIN}/backlog-advisor`,
  description: "Recommends what to play next, scored against the genres you finish, what players with a similar shelf own, the era you play and how well a game is rated.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: { "@type": "Organization", name: "TechPlay", url: ORIGIN },
  featureList: ["Reads your own game collection", "Scores games against the genres you finish", "Compares your shelf with players who share it", "Ranks by community score alongside personal fit"],
};

/* The page is the same for everyone; the cards come in the browser, from the signed-in member's own shelf (Deal.tsx) */
export default async function Backlog() {
  const d = await getMenus();
  return (
    <Session>
      <Ld d={tool} /><Ld d={crumbs(ORIGIN, [["Home", "/"], ["Backlog Advisor", "/backlog-advisor"]])} />
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main"><Deal /></main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
