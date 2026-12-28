import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../latest/feed.css";
import "./store.css";
import type { ReactNode } from "react";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getPremiere, PNAV } from "@/lib/premiere";

/* The page around the Shop, a product and the cart: the site's header and footer, as wide as the front page's sections */
export async function ShopShell({ children }: { children: ReactNode }) {
  const d = await getPremiere();
  return (
    <Session>
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main">{children}</main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
