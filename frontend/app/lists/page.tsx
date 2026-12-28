import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../latest/feed.css";
import "./maker.css";
import { getPremiere, PNAV } from "@/lib/premiere";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getMade, getShelf } from "./data";
import { Maker } from "./Maker";

export const metadata = { title: "Game Lists: TechPlay" };

/* The one place lists are made: the page opens on the list itself. ?make=tier (or top10, top25, top100, genre, custom) opens that kind. */
export default async function Lists({ searchParams }: { searchParams: Promise<{ make?: string }> }) {
  const [{ make }, d, made, shelf] = await Promise.all([searchParams, getPremiere(), getMade(), getShelf()]);
  return (
    <Session>
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main"><Maker shelf={shelf} made={made} make={make} /></main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
