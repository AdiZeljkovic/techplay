import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../_section/listing.css";
import "./maker.css";
import { getMenus, PNAV } from "@/lib/premiere";
import { generatePageMetadata } from "@/lib/seo";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { Ld } from "@/components/Ld";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getMade, ldLists } from "./data";
import { Maker } from "./Maker";
import { DisplayAd } from "@/components/ads/AdSense";

const TITLE = "Game Lists", ABOUT = "Rankings made by the community: Top 10s, Top 100s and genre lists, with the games in the order somebody put them.";
export const generateMetadata = () => generatePageMetadata("/lists", { title: TITLE, description: ABOUT });
export const revalidate = 300;

/* The one place lists are made: the page opens on the list itself. ?make=tier (or top10, top25, top100, genre, custom) opens that
   kind and ?edit=12 one of your own; the Maker reads both in the browser, so this page is the same for everyone. */
export default async function Lists() {
  const [d, made] = await Promise.all([getMenus(), getMade()]);
  return (
    <Session>
      <div className="P feed">
        <Ld of={ldLists(TITLE, "/lists", ABOUT, made)} />
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main"><Maker made={made} /><aside className="wrap ad adb adb--end" aria-label="Advertisement"><DisplayAd /></aside></main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
