import "./premiere/premiere.css";
import "./premiere/head.css";
import "./premiere/home.css";
import { Foot } from "./premiere/Foot";
import { menusX } from "./premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog, SearchTrigger } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getPremiere, PNAV } from "@/lib/premiere";

export const metadata = { title: "Page not found", robots: { index: false, follow: false } };
const GO: [string, string][] = [["News", "/news"], ["Reviews", "/reviews"], ["Games", "/games"], ["Release calendar", "/calendar"], ["Guides", "/guides"]];

export default async function NotFound() {
  return (
    <Session>
      <div className="P">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(await getPremiere())} />
        <main id="main" className="lost">
          <h1>There is nothing at this address</h1>
          <p>It was probably renamed, retired, or lost a character somewhere along the way.</p>
          <SearchTrigger className="find" label="Search any game" />
          <p className="lost__a">{GO.map(([l, h]) => <a className="btn" key={h} href={h}>{l}</a>)}</p>
        </main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}