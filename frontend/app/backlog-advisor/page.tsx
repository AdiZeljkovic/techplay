import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../_section/listing.css";
import "./advisor.css";
import "./pitch.css";
import { api, ORIGIN } from "@/lib/api";
import { ground, vivid } from "@/lib/colour";
import { clean } from "@/lib/format";
import { getMenus, PNAV } from "@/lib/premiere";
import { generatePageMetadata } from "@/lib/seo";
import { ratio } from "@/lib/shape";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { crumbs, Ld } from "../games/Ld";
import { Deal } from "./Deal";
import { Pitch, type Shown } from "./Pitch";
import { DisplayAd } from "@/components/ads/AdSense";

export const generateMetadata = () => generatePageMetadata("/backlog-advisor", { title: "Backlog Advisor", description: "Personalised game recommendations scored against your own collection — the genres you finish, the players who share your shelf, and how good the game actually is." });

const tool = {
  "@context": "https://schema.org", "@type": "WebApplication", name: "Backlog Advisor", applicationCategory: "GameApplication", operatingSystem: "Web Browser", url: `${ORIGIN}/backlog-advisor`,
  description: "Recommends what to play next, scored against the genres you finish, what players with a similar shelf own, the era you play and how well a game is rated.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: { "@type": "Organization", name: "TechPlay", url: ORIGIN },
  featureList: ["Reads your own game collection", "Scores games against the genres you finish", "Compares your shelf with players who share it", "Ranks by community score alongside personal fit"],
};

/* Today's cards for the guest's page: the first three of the day's deck whose cover is as tall as a card */
async function handOf(cards: any[]): Promise<Shown[]> {
  const tall = await Promise.all(cards.map(async (g) => (await ratio(g.cover_url)) < .9)), three = cards.filter((_, i) => tall[i]).slice(0, 3);
  return Promise.all(three.map(async (g) => ({ slug: g.slug, name: clean(g.name), cover: g.cover_url, year: String(g.released ?? "").slice(0, 4), genre: g.genres?.[0] ?? "", tone: ground(await vivid(g.cover_url)) })));
}

/* A guest reads what the tool is (Pitch.tsx). A member gets the tool, with cards that come in the browser from their own shelf (Deal.tsx) */
export default async function Backlog() {
  const [d, deck] = await Promise.all([getMenus(), api("/backlog/deck", 3600)]), hand = await handOf(deck?.data?.cards ?? []);
  return (
    <Session>
      <Ld d={tool} /><Ld d={crumbs(ORIGIN, [["Home", "/"], ["Backlog Advisor", "/backlog-advisor"]])} />
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main"><Pitch hand={hand} weights={deck?.data?.weights ?? {}} games={d.count} /><Deal /><aside className="wrap ad adb adb--end" aria-label="Advertisement"><DisplayAd /></aside></main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
